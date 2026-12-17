import type { FluxoraCore } from './core.ts';
import type { GestureEvent, GesturePoint, Mod, ModPack, Program } from './types.ts';
import { packMod, unpackMod } from './mapping.ts';
import { perfOf } from './sound.ts';
import { Emitter } from './util.ts';
// Looper na żywo: zapisuje gesty w ćwierćnutach, więc odtwarza też obraz i reaguje na zmianę BPM.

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

interface Stroke {
  /** Końcówka nazwy ścieżki: każdy kontroler ma w pętli własny kanał dźwięku. */
  part?: string;
  s: number;
  ev: Point[];
  prog: Program;
  n: number;
}
export interface LoopLayer {
  strokes: Stroke[];
  open: Map<string, Stroke>;
  mute: boolean;
  lane: string;
}
const laneOf = (l: LoopLayer, s: Stroke) => l.lane + (s.part ? '-' + s.part : '');
interface LoopPlayer {
  l: LoopLayer;
  s: Stroke;
  at: number;
  i: number;
  id: string;
  last: Point;
}
export type LooperState = 'empty' | 'armed' | 'rec' | 'over' | 'play' | 'stop';

export class Looper extends Emitter<{ change: void }> {
  private c: FluxoraCore;
  private players: LoopPlayer[] = [];
  private seq = 0;
  private epoch = 0;
  private cur: LoopLayer | null = null;
  layers: LoopLayer[] = [];
  len = 0;
  state: LooperState = 'empty';

  constructor(core: FluxoraCore) {
    super();
    this.c = core;
    this.players = [];
    this.seq = 0;
    this.reset();
  }
  reset() {
    this.stopPlayers();
    this.c.audio?.dropChannels((k: string) => k.startsWith('loop'));
    this.layers = [];
    this.len = 0;
    this.state = 'empty';
    this.cur = null;
    this.emit('change');
  }
  get beat() {
    return this.c.transport.beat;
  }
  get progress() {
    return this.len ? ((((this.beat - this.epoch) / this.len) % 1) + 1) % 1 : 0;
  }
  set(s: LooperState) {
    this.state = s;
    this.emit('change');
  }
  toggle() {
    // przycisk na dole: nagraj, zamknij, a gotową pętlę wyłącz i włącz
    if (this.state === 'empty') this.arm('armed');
    else if (this.state === 'armed') this.cancel();
    else if (this.state === 'stop') this.play();
    else if (this.state === 'play') this.stop();
    else this.finish();
  }
  private arm(s: 'armed' | 'over') {
    this.cur = { strokes: [], open: new Map(), mute: false, lane: 'loop' + ++this.seq };
    this.set(s);
  }
  /** Nagrywanie kolejnej warstwy. Wyłączona pętla najpierw rusza. */
  dub() {
    if (this.state === 'stop') this.play();
    if (this.state === 'play') this.arm('over');
  }
  /** Porzuca to, co się właśnie nagrywa. Gotowe warstwy zostają. */
  cancel() {
    if (!this.layers.length) return this.reset();
    this.cur = null;
    if (this.state === 'over') this.set('play');
  }
  finish() {
    const c = this.cur,
      now = this.beat;
    if (!c) return;
    for (const s of c.open.values())
      s.ev.push([
        now - this.epoch - s.s,
        ...(s.ev[s.ev.length - 1].slice(1) as [number, number, number, number, number, number, ModPack?])
      ]);
    c.open.clear();
    if (!this.len) {
      if (!c.strokes.length) return this.reset();
      this.len = BAR * Math.max(1, Math.ceil((now - this.epoch - 0.75) / BAR));
    }
    for (const s of c.strokes) {
      s.s = ((s.s % this.len) + this.len) % this.len;
      s.n = Math.ceil((now - this.epoch - s.s - 0.5) / this.len);
    }
    if (c.strokes.length) this.layers.push(c);
    this.cur = null;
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
    if (this.state !== 'rec' && this.state !== 'over') return;
    const b = this.beat - this.epoch;
    if (ev.type === 'down') {
      const s: Stroke = { s: b, ev: [pack(0, ev)], prog: ev.prog!, n: 0, part: ev.ctl };
      c.strokes.push(s);
      c.open.set(ev.id, s);
    } else {
      const s = c.open.get(ev.id);
      if (s) {
        s.ev.push(pack(b - s.s, ev));
        if (ev.type === 'up') c.open.delete(ev.id);
      }
    }
  }
  play() {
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
  stopPlayers() {
    for (const p of this.players || [])
      this.c.input({ type: 'up', id: p.id, src: 'loop', lane: laneOf(p.l, p.s), prog: p.s.prog, ...unpack(p.last) });
    this.players = [];
  }
  mute(i: number) {
    const l = this.layers[i];
    l.mute = !l.mute;
    if (l.mute) this.cut(l);
    this.emit('change');
  }
  remove(i: number) {
    const [l] = this.layers.splice(i, 1);
    this.cut(l);
    if (!this.layers.length) this.reset();
    else this.emit('change');
  }
  cut(l: LoopLayer) {
    this.players = this.players.filter((p) => {
      if (p.l !== l) return true;
      this.c.input({ type: 'up', id: p.id, src: 'loop', lane: laneOf(l, p.s), prog: p.s.prog, ...unpack(p.last) });
      return false;
    });
  }
  tick() {
    if (!this.layers.length || this.state === 'stop') return;
    const tr = this.c.transport,
      hz = tr.beatAt(tr.clock() + 0.05);
    for (const l of this.layers)
      for (const s of l.strokes) {
        let at;
        while ((at = this.epoch + s.n * this.len + s.s) <= hz) {
          s.n++;
          if (!l.mute && hz - at < 0.7) this.players.push({ l, s, at, i: 0, id: 'L' + this.seq++, last: s.ev[0] });
        }
      }
    this.players = this.players.filter((p) => {
      const ev = p.s.ev;
      while (p.i < ev.length && p.at + ev[p.i][0] <= hz) {
        const e = (p.last = ev[p.i]);
        this.c.input({
          type: p.i === 0 ? 'down' : p.i === ev.length - 1 ? 'up' : 'move',
          id: p.id,
          src: 'loop',
          lane: laneOf(p.l, p.s),
          prog: p.s.prog,
          t: tr.timeAt(p.at + e[0]),
          ...unpack(e)
        });
        p.i++;
      }
      if (p.i >= ev.length && ev.length === 1)
        this.c.input({ type: 'up', id: p.id, src: 'loop', lane: laneOf(p.l, p.s), prog: p.s.prog, ...unpack(p.last) });
      return p.i < ev.length;
    });
  }
}
