import type { FluxoraCore } from './core.ts';
import type { GestureEvent, GesturePoint, LoopData, Mod, ModPack, NoteEvent, Program, Session } from './types.ts';
import { packMod, unpackMod } from './mapping.ts';
import { makeSession, makeTrack } from './recording/model.ts';
import { perfOf } from './sound.ts';
import { clamp, Emitter } from './util.ts';
// Looper na żywo: zapisuje gesty w ćwierćnutach, więc odtwarza też obraz i reaguje na zmianę BPM.
// Każda warstwa ma własne brzmienie, kanał dźwięku, głośność, panoramę, wyciszenie i solo.

const r3 = (v: number) => Math.round((v || 0) * 1000) / 1000;
type Point = [
  t: number,
  x: number,
  y: number,
  speed: number,
  swirl: number,
  press: number,
  finger?: number,
  mod?: ModPack
];
const pack = (t: number, g: GesturePoint & { finger?: number; mod?: Mod }): Point => {
  const p: Point = [Math.round(t * 1e4) / 1e4, r3(g.x), r3(g.y), r3(g.speed), r3(g.swirl), r3(g.press), g.finger || 0];
  const mod = packMod(g.mod);
  if (mod) p.push(mod);
  return p;
};
const unpack = (e: Point) => ({
  x: e[1],
  y: e[2],
  speed: e[3],
  swirl: e[4],
  press: e[5],
  finger: e[6] ?? 0,
  mod: unpackMod(e[7])
});
const BAR = 4;
/** Ile warstw unosi telefon danej klasy (Device.audio). Więcej grałoby z zacięciami. */
const LIMIT = [3, 4, 6, 8] as const;
const COLORS = ['#35d6ff', '#ff5ad9', '#ffd35a', '#5fe3a1', '#8f7bff', '#ff8a4c', '#37e6cf', '#ff6b81'];

interface Stroke {
  /** Końcówka nazwy ścieżki: każdy kontroler ma w pętli własny kanał dźwięku. */
  part?: string;
  s: number;
  ev: Point[];
  prog: Program;
  n: number;
  /** Gest jest zamknięty i ułożony w pętli. */
  done?: boolean;
}
export interface LoopLayer {
  strokes: Stroke[];
  open: Map<string, Stroke>;
  lane: string;
  name: string;
  color: string;
  gain: number;
  pan: number;
  mute: boolean;
  solo: boolean;
}
export interface LoopOptions {
  /** Odliczanie przed pierwszą warstwą, w taktach. 0 = nagrywanie rusza z pierwszym dotykiem. */
  count: 0 | 1 | 2;
  /** Długość pętli w taktach. 0 = do zamknięcia przyciskiem. */
  bars: 0 | 1 | 2 | 4 | 8;
  /** Wyrównanie początków nut: ile kroków ma ćwierćnuta. 0 = tak, jak zagrano. */
  q: 0 | 1 | 2 | 4;
}
const OPTIONS: { [K in keyof LoopOptions]: readonly LoopOptions[K][] } = {
  count: [0, 1, 2],
  bars: [0, 1, 2, 4, 8],
  q: [0, 1, 2, 4]
};
const laneOf = (l: LoopLayer, s: Stroke) => l.lane + (s.part ? '-' + s.part : '');
const partName = (p?: string) => (p === 'L' ? ', lewy' : p === 'R' ? ', prawy' : '');
interface LoopPlayer {
  l: LoopLayer;
  s: Stroke;
  at: number;
  i: number;
  id: string;
  last: Point;
}
export type LooperState = 'empty' | 'armed' | 'count' | 'rec' | 'over' | 'play' | 'stop';

export class Looper extends Emitter<{ change: void }> {
  private c: FluxoraCore;
  private players: LoopPlayer[] = [];
  private seq = 0;
  private epoch = 0;
  private cur: LoopLayer | null = null;
  /** Warstwa nagrywana od nowa: milczy, a po udanym nagraniu ustępuje nowej. */
  private swap: LoopLayer | null = null;
  /** Usunięte warstwy, do przywrócenia. */
  private gone: { l: LoopLayer; at: number; len: number }[] = [];
  layers: LoopLayer[] = [];
  len = 0;
  state: LooperState = 'empty';
  opts: LoopOptions = { count: 0, bars: 0, q: 0 };

  constructor(core: FluxoraCore, opts?: Partial<LoopOptions>) {
    super();
    this.c = core;
    this.setOptions(opts ?? {});
    this.reset();
  }
  setOptions(o: Partial<LoopOptions>) {
    for (const k of ['count', 'bars', 'q'] as const)
      if ((OPTIONS[k] as readonly unknown[]).includes(o[k])) Object.assign(this.opts, { [k]: o[k] });
    this.emit('change');
  }
  reset() {
    this.stopPlayers();
    this.c.audio?.dropChannels((k: string) => k.startsWith('loop'));
    this.layers = [];
    this.gone = [];
    this.len = 0;
    this.state = 'empty';
    this.cur = this.swap = null;
    this.emit('change');
  }
  get beat() {
    return this.c.transport.beat;
  }
  get progress() {
    if (this.state === 'count') return clamp(1 + (this.beat - this.epoch) / (this.opts.count * BAR || 1));
    if (this.state === 'rec') return this.opts.bars ? clamp((this.beat - this.epoch) / (this.opts.bars * BAR)) : 0;
    return this.len ? ((((this.beat - this.epoch) / this.len) % 1) + 1) % 1 : 0;
  }
  get max(): number {
    return LIMIT[this.c.device?.audio ?? 3];
  }
  get full() {
    return this.layers.length >= this.max;
  }
  get canRestore() {
    return this.gone.length > 0;
  }
  /** Metronom stuka podczas odliczania także wtedy, gdy jest wyłączony. */
  counting(beat: number) {
    return this.state === 'count' && beat < this.epoch;
  }
  /** Warstwa, którą słychać: solo ma pierwszeństwo przed resztą. */
  audible(l: LoopLayer) {
    return l !== this.swap && !l.mute && (l.solo || !this.layers.some((x) => x.solo));
  }
  /** Nagrywana właśnie warstwa, do podglądu na osi czasu. */
  get take() {
    return this.cur;
  }
  set(s: LooperState) {
    this.state = s;
    this.emit('change');
  }
  toggle() {
    // przycisk na dole: nagraj, zamknij, a gotową pętlę wyłącz i włącz
    if (this.state === 'empty') this.arm(this.opts.count ? 'count' : 'armed');
    else if (this.state === 'armed' || this.state === 'count') this.cancel();
    else if (this.state === 'stop') this.play();
    else if (this.state === 'play') this.stop();
    else this.finish();
  }
  private arm(s: 'armed' | 'count' | 'over') {
    const used = new Set(this.layers.map((l) => l.color));
    this.cur = {
      strokes: [],
      open: new Map(),
      lane: 'loop' + ++this.seq,
      name: '',
      color: COLORS.find((c) => !used.has(c)) ?? COLORS[0],
      gain: 1,
      pan: 0,
      mute: false,
      solo: false
    };
    if (s === 'count') {
      const tr = this.c.transport;
      tr.origin = tr.clock() + 0.1;
      tr.resync();
      this.epoch = this.opts.count * BAR;
    }
    this.set(s);
  }
  /** Nagrywanie kolejnej warstwy albo, z numerem, tej samej od nowa. Wyłączona pętla najpierw rusza. */
  dub(i?: number) {
    const old = i === undefined ? null : this.layers[i];
    if (!old && this.full) return false;
    if (this.state === 'stop') this.play();
    if (this.state !== 'play') return false;
    this.swap = old;
    if (old) this.cut(old);
    this.arm('over');
    return true;
  }
  /** Porzuca to, co się właśnie nagrywa. Gotowe warstwy zostają. */
  cancel() {
    if (!this.layers.length) return this.reset();
    if (this.cur) this.cut(this.cur);
    this.cur = this.swap = null;
    if (this.state === 'over') this.set('play');
  }
  /** Układa zakończony gest w pętli i wyznacza okrążenie, od którego ma się powtarzać. */
  private seal(s: Stroke) {
    const now = this.beat - this.epoch;
    const { q } = this.opts;
    if (q) s.s = Math.round(s.s * q) / q;
    s.s = ((s.s % this.len) + this.len) % this.len;
    s.n = Math.ceil((now - s.s - 0.5) / this.len);
    s.done = true;
  }
  finish() {
    const c = this.cur;
    if (!c) return;
    const now = this.beat - this.epoch;
    for (const s of c.open.values()) {
      const [, ...body] = s.ev[s.ev.length - 1];
      s.ev.push([Math.max(0, now - s.s), ...body] as Point);
    }
    c.open.clear();
    if (!this.len) {
      if (!c.strokes.length) return this.reset();
      const { bars } = this.opts;
      this.len = BAR * (bars && now > bars * BAR - 0.1 ? bars : Math.max(1, Math.ceil((now - 0.75) / BAR)));
    }
    for (const s of c.strokes) if (!s.done) this.seal(s);
    if (c.strokes.length) {
      const old = this.swap;
      if (old) {
        Object.assign(c, { name: old.name, color: old.color, gain: old.gain, pan: old.pan });
        const at = this.layers.indexOf(old);
        this.layers[at] = c;
        this.gone.push({ l: old, at: -1, len: this.len });
      } else {
        c.name ||= c.strokes[0].prog.name || 'Warstwa';
        this.layers.push(c);
      }
    }
    this.cur = this.swap = null;
    this.mix();
    this.set('play');
  }
  capture(ev: GestureEvent) {
    // wołane przez FluxoraCore dla gestów na żywo
    const c = this.cur;
    if (!c) return;
    if (this.state === 'armed' && ev.type === 'down') {
      const tr = this.c.transport,
        b = tr.beat;
      if (this.c.settings.state.metro || perfOf(ev.prog!).gate) this.epoch = Math.round(b);
      else {
        tr.origin = tr.clock();
        tr.resync();
        this.epoch = 0;
      }
      this.set('rec');
    }
    const b = this.beat - this.epoch;
    // przy odliczaniu pierwsza nuta bywa odrobinę za wcześnie: wtedy należy do początku pętli
    if (this.state === 'count' && (ev.type !== 'down' || b < -0.4) && !c.open.has(ev.id)) return;
    if (!['count', 'rec', 'over'].includes(this.state)) return;
    if (ev.type === 'down') {
      const s: Stroke = { s: Math.max(0, b), ev: [pack(0, ev)], prog: ev.prog!, n: 0, part: ev.ctl };
      c.strokes.push(s);
      c.open.set(ev.id, s);
    } else {
      const s = c.open.get(ev.id);
      if (!s) return;
      s.ev.push(pack(Math.max(0, b - s.s), ev));
      if (ev.type !== 'up') return;
      c.open.delete(ev.id);
      // dogrywanie: gotowy gest wraca już w następnym okrążeniu
      if (this.state === 'over') this.seal(s);
    }
  }
  play() {
    if (!this.len) return;
    // włączona pętla zaczyna od początku; przy metronomie i pulsach czeka na najbliższą ćwierćnutę
    const grid = this.c.settings.state.metro || this.layers.some((l) => l.strokes.some((s) => perfOf(s.prog).gate));
    const n = this.beat;
    this.epoch = grid ? Math.ceil(n) : n;
    for (const l of this.layers) for (const s of l.strokes) s.n = Math.ceil((n - this.epoch - s.s) / this.len);
    this.set('play');
  }
  stop() {
    if (this.cur) this.finish();
    this.stopPlayers();
    if (this.len) this.set('stop');
  }
  private event(type: GestureEvent['type'], l: LoopLayer, s: Stroke, id: string, p: Point, t?: number): GestureEvent {
    const g = unpack(p);
    if (l.pan) g.mod = { ...g.mod, pan: (g.mod?.pan ?? 0) + l.pan };
    return {
      type,
      id,
      src: 'loop',
      lane: laneOf(l, s),
      prog: s.prog,
      label: (l.name || 'Looper') + partName(s.part),
      vol: l.gain,
      t,
      ...g
    };
  }
  private stopPlayers() {
    for (const p of this.players) this.c.input(this.event('up', p.l, p.s, p.id, p.last));
    this.players = [];
  }
  cut(l: LoopLayer) {
    this.players = this.players.filter((p) => {
      if (p.l !== l) return true;
      this.c.input(this.event('up', l, p.s, p.id, p.last));
      return false;
    });
  }

  // --- warstwy ---
  /** Zmiana nazwy, głośności, panoramy, wyciszenia lub solo. */
  edit(i: number, o: Partial<Pick<LoopLayer, 'name' | 'gain' | 'pan' | 'mute' | 'solo'>>) {
    const l = this.layers[i];
    if (!l) return;
    Object.assign(l, o);
    for (const x of this.layers) if (!this.audible(x)) this.cut(x);
    this.mix();
    this.emit('change');
  }
  mute(i: number) {
    this.edit(i, { mute: !this.layers[i]?.mute });
  }
  /** Poziomy kanałów. Wołane też po zbudowaniu silnika od nowa. */
  mix() {
    for (const l of this.layers) for (const part of ['', '-L', '-R']) this.c.audio?.laneGain(l.lane + part, l.gain);
  }
  remove(i: number) {
    const [l] = this.layers.splice(i, 1);
    if (!l) return;
    this.cut(l);
    this.gone.push({ l, at: i, len: this.len });
    if (this.gone.length > 12) this.gone.shift();
    this.c.audio?.dropChannels((k: string) => k === l.lane || k.startsWith(l.lane + '-'));
    if (!this.layers.length) {
      this.cur = this.swap = null;
      this.len = 0;
      this.state = 'empty';
    }
    this.emit('change');
  }
  /** Usuwa wszystko, ale warstwy można jeszcze przywrócić. */
  clear() {
    if (this.cur) this.cancel();
    while (this.layers.length) this.remove(this.layers.length - 1);
  }
  /** Cofa ostatnią warstwę. */
  undo() {
    if (this.cur) return this.cancel();
    this.remove(this.layers.length - 1);
  }
  /** Przywraca ostatnio usuniętą albo nagraną od nowa warstwę. */
  restore() {
    if (this.cur) return;
    const g = this.gone[this.gone.length - 1];
    if (!g || (this.len && this.len !== g.len) || (g.at >= 0 && this.full)) return;
    this.gone.pop();
    const fresh = !this.layers.length;
    if (g.at < 0) {
      // wersja sprzed nagrania od nowa wraca na swoje miejsce, a nowsza trafia do kosza
      const at = this.layers.findIndex((l) => l.color === g.l.color);
      if (at >= 0) {
        this.cut(this.layers[at]);
        this.layers[at] = g.l;
      } else this.layers.push(g.l);
    } else this.layers.splice(Math.min(g.at, this.layers.length), 0, g.l);
    this.len = g.len;
    this.mix();
    if (fresh) return this.play();
    const now = this.beat - this.epoch;
    for (const s of g.l.strokes) s.n = Math.ceil((now - s.s) / this.len);
    this.emit('change');
  }

  // --- zapis ---
  /** Pętla jako sesja Studia: tyle powtórzeń, ile trzeba, każda warstwa na własnej ścieżce. */
  toSession(times: number, name: string): Session | null {
    if (!this.layers.length) return null;
    const { bpm } = this.c.transport;
    const sec = 60 / bpm;
    const dur = this.len * times * sec;
    const progs: Program[] = [];
    const index = (p: Program) => {
      const i = progs.indexOf(p);
      return i < 0 ? progs.push(p) - 1 : i;
    };
    const tracks = this.layers.flatMap((l) => {
      const parts = [...new Set(l.strokes.map((s) => s.part))];
      return parts.map((part) => {
        const ev: NoteEvent[] = [];
        let n = 0;
        for (let k = 0; k < times; k++)
          for (const s of l.strokes) {
            if (s.part !== part) continue;
            const at = (k * this.len + s.s) * sec;
            const id = n++;
            const last = s.ev.length - 1;
            for (let i = 0; i <= Math.max(1, last); i++) {
              const e = s.ev[Math.min(i, last)];
              const t = at + e[0] * sec;
              const end = i >= last || t >= dur;
              const kind = i === 0 ? 'd' : end ? 'u' : 'm';
              const row = [Math.min(t, dur), kind, id, e[1], e[2], e[3], e[4], e[5], index(s.prog)] as NoteEvent;
              if (e[7]) row.push(e[6] ?? 0, e[7]);
              else if (e[6]) row.push(e[6]);
              ev.push(row);
              if (i > 0 && end) break;
            }
          }
        const t = makeTrack(
          l.name + partName(part),
          ev.sort((a, b) => a[0] - b[0]),
          dur
        );
        Object.assign(
          t,
          { gain: l.gain, mute: l.mute, solo: l.solo },
          l.pan ? { pan: l.pan } : {},
          part ? { ctl: part } : {}
        );
        return t;
      });
    });
    const loop: LoopData = {
      len: this.len,
      layers: this.layers.map(({ name, color, gain, pan, mute, solo, strokes }) => ({
        ...{ name, color, gain, pan, mute, solo },
        strokes: strokes.map((s) => ({ s: s.s, ev: s.ev, prog: index(s.prog), ...(s.part ? { part: s.part } : {}) }))
      }))
    };
    return makeSession({
      name,
      dur,
      bpm,
      progs,
      automation: [{ t: 0, k: 'scene', v: this.c.settings.snapshot() }],
      tracks,
      edited: true,
      loop
    });
  }
  /** Otwiera zapisaną pętlę z powrotem do grania. */
  load(s: Session) {
    const d = s.loop;
    if (!d) return false;
    this.reset();
    this.len = d.len;
    this.layers = d.layers.slice(0, this.max).map((l) => ({
      ...l,
      open: new Map(),
      lane: 'loop' + ++this.seq,
      strokes: l.strokes.map((x) => ({ ...x, ev: x.ev as Point[], prog: s.progs[x.prog], n: 0, done: true }))
    }));
    this.mix();
    this.play();
    return true;
  }

  tick() {
    const tr = this.c.transport;
    if (this.state === 'count' && this.beat >= this.epoch) this.set('rec');
    const { bars } = this.opts;
    if (this.state === 'rec' && bars && this.beat - this.epoch >= bars * BAR) this.finish();
    if (!this.len || this.state === 'stop') return;
    const hz = tr.beatAt(tr.clock() + 0.05);
    for (const l of this.cur ? [...this.layers, this.cur] : this.layers) {
      const on = this.audible(l);
      for (const s of l.strokes) {
        if (!s.done) continue;
        let at;
        while ((at = this.epoch + s.n * this.len + s.s) <= hz) {
          s.n++;
          if (on && hz - at < 0.7) this.players.push({ l, s, at, i: 0, id: 'L' + this.seq++, last: s.ev[0] });
        }
      }
    }
    this.players = this.players.filter((p) => {
      const ev = p.s.ev;
      while (p.i < ev.length && p.at + ev[p.i][0] <= hz) {
        const e = (p.last = ev[p.i]);
        const type = p.i === 0 ? 'down' : p.i === ev.length - 1 ? 'up' : 'move';
        this.c.input(this.event(type, p.l, p.s, p.id, e, tr.timeAt(p.at + e[0])));
        p.i++;
      }
      if (p.i >= ev.length && ev.length === 1) this.c.input(this.event('up', p.l, p.s, p.id, p.last));
      return p.i < ev.length;
    });
  }
}

/** Czy plik z zewnątrz zawiera poprawną pętlę. Niepoprawna nie blokuje samej sesji. */
export function validLoop(s: Session) {
  const d = s.loop;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  return (
    !!d &&
    num(d.len) &&
    d.len >= 1 &&
    Array.isArray(d.layers) &&
    d.layers.length > 0 &&
    d.layers.every(
      (l) =>
        num(l.gain) &&
        num(l.pan) &&
        /^#[0-9a-f]{6}$/i.test(l.color) &&
        Array.isArray(l.strokes) &&
        l.strokes.every(
          (x) =>
            num(x.s) && !!s.progs[x.prog] && x.ev?.length > 0 && x.ev.every((e) => num(e[0]) && num(e[1]) && num(e[2]))
        )
    )
  );
}
