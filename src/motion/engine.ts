import type { Fx, GestureEvent, Mod, Program, Vis } from '../engine/types.ts';
import { clamp, Emitter } from '../engine/util.ts';
import {
  type Action,
  type Axis,
  type FxMod,
  GESTURES,
  type HandConfig,
  type Lock,
  type MotionConfig,
  type SideId,
  SIDES
} from './config.ts';
import { type Detected, GestureDetector } from './detect.ts';
import { Calibrator } from './calibrate.ts';
import { AxisFilter, ease, shape } from './feel.ts';
import { Orientation, type Pose } from './fusion.ts';
import { Segmenter, type Trace } from './lab.ts';
import type { ChordId } from '../engine/chords.ts';
import type { ImuSample } from './imu.ts';

// Motion Engine: próbki ruchu -> wirtualny palec. Dźwięk i obraz dostają zwykłe gesty przez FluxoraCore.input(),
// więc looper, nagrywanie i symulacja cieczy działają tak samo jak przy dotyku.

/** To, czego silnik ruchu potrzebuje od aplikacji. */
export interface MotionHost {
  input(ev: GestureEvent): void;
  /** Brzmienie ręki. follow = to bieżące brzmienie, więc trzymana nuta idzie za suwakami. */
  program(h: HandConfig, sound: string): { prog: Program; follow: boolean };
  /** Dźwięki harmonii: o ile półtonów wyżej gra nuta oddalona o podaną liczbę stopni skali. */
  interval(prog: Program, x: number, degrees: number): number;
  /** Stopnie akordu w skali danego brzmienia. */
  chord(prog: Program, id: ChordId): readonly number[];
  /** Skończony ruch ręki, do porównania z własnymi gestami. */
  trace(x: Trace, side: SideId, playing: boolean, button: boolean): void;
  fx(mods: readonly FxMod[], burst: number): void;
  action(a: Action, side: SideId): void;
  /** Zdarzenie do zapisu w sesji. */
  mark(name: string, v: unknown): void;
  now(): number;
}
export type { Fx, Vis };

/** Przy tych akcjach przycisku szybkie kliknięcia są zwykłą obsługą, więc nie włączają „Zawsze włączone”. */
const STEPS: ReadonlySet<string> = new Set([
  ...['next', 'prev', 'inst', 'rack', 'theme', 'record', 'loop', 'dub', 'undo', 'hit', 'always']
]);

interface Note {
  id: string;
  /** Koniec nuty o stałej długości; 0 = do puszczenia. */
  end: number;
  mod: Partial<Mod>;
}
const MOVE_GAP = 0.01;
const FX_GAP = 0.04;
/** Tyle bez próbek oznacza przerwany strumień: dźwięk gaśnie, zamiast wisieć. */
export const STALL = 0.35;

export class Hand {
  readonly side: SideId;
  readonly name: string;
  readonly index: number;
  readonly orient = new Orientation();
  readonly detect = new GestureDetector();
  /** Czy z tej strony płyną dane. */
  live = false;
  button = false;
  x = 0.5;
  y = 0.5;
  readonly fx = new AxisFilter();
  readonly fy = new AxisFilter();
  readonly cut = new Segmenter();
  /** Trwająca kalibracja: kontroler wtedy nie gra. */
  cal: Calibrator | null = null;
  /** Rodzaj akordu wybrany obrotem w chwili naciśnięcia. */
  chord: ChordId = 'none';
  axes: Record<Axis, number> = { tiltX: 0, tiltY: 0, twist: 0, speed: 0 };
  /** Czy dźwięk lub sterowanie jest teraz włączone. */
  active = false;
  note: Note | null = null;
  extra = new Map<number, Note>();
  lastGesture = '';
  lastGestureAt = -9;
  seen = -9;
  sampleT: number | null = null;
  latched = false;
  /** „Zawsze włączone”: gra bez trzymania przycisku, aż do wyłączenia. */
  always = false;
  /** Wyciszona tym samym skrótem, gdy kontroler i tak gra cały czas. */
  muted = false;
  quietFrom = -1;
  hold = 0;
  sent = { t: -9, x: 0.5, y: 0.5, speed: 0 };

  constructor(side: SideId, index: number) {
    this.side = side;
    this.index = index;
    this.name = SIDES.find((s) => s.id === side)!.name;
  }
}

export class MotionEngine extends Emitter<{
  change: void;
  gesture: { side: SideId; id: string };
  always: { side: SideId; on: boolean };
}> {
  readonly hands: Hand[] = SIDES.map((s, i) => new Hand(s.id, i));
  config: MotionConfig;
  /** Wstrzymanie: pauza nagrania albo aplikacja w tle. */
  paused = false;
  private host: MotionHost;
  private seq = 0;
  private burst = 0;
  private burstUntil = -9;
  private fxAt = -9;
  private fxOn = false;
  private harmonyAt = -9;

  constructor(host: MotionHost, config: MotionConfig) {
    super();
    this.host = host;
    this.config = config;
  }
  hand(side: SideId) {
    return this.hands.find((h) => h.side === side)!;
  }
  cfg(h: Hand): HandConfig {
    return this.config.hands[h.side];
  }
  get any() {
    return this.hands.some((h) => h.live);
  }

  // --- cykl życia ---
  /** Nowy strumień danych: filtr od zera i pomiar spoczynku. */
  attach(side: SideId, bias?: [number, number, number], grip?: number) {
    const h = this.hand(side);
    this.silence(h);
    h.muted = false;
    if (bias) h.orient.bias = [...bias];
    h.orient.grip = grip ?? 0;
    h.orient.restart();
    h.detect.reset();
    h.fx.reset();
    h.fy.reset();
    h.cut.reset();
    h.cal = null;
    h.sampleT = null;
    h.live = true;
    h.seen = this.host.now();
    this.emit('change');
  }
  /** Koniec strumienia jednej ręki. Druga gra dalej. */
  detach(side: SideId) {
    const h = this.hand(side);
    this.silence(h);
    h.live = false;
    h.button = false;
    h.cal = null;
    if (!this.any) this.burstUntil = -9;
    this.flushFx(true);
    this.emit('change');
  }
  /** Nowe ustawienia. Przy zmianie trybu, roli lub brzmienia gasną wszystkie nuty kontrolerów. */
  setConfig(c: MotionConfig) {
    const hard = SIDES.some(({ id }) => {
      const a = this.config.hands[id];
      const b = c.hands[id];
      return (
        c.mode !== this.config.mode ||
        a.role !== b.role ||
        a.activation !== b.activation ||
        a.button !== b.button ||
        a.sound !== b.sound ||
        a.color !== b.color ||
        a.perf !== b.perf ||
        (['chord', 'quant', 'root', 'scale', 'oct', 'octs', 'glide'] as const).some((k) => a[k] !== b[k])
      );
    });
    if (hard) {
      this.releaseAll();
      for (const h of this.hands) h.muted = false;
    }
    this.config = c;
    for (const h of this.hands) {
      h.detect.threshold = this.cfg(h).hit;
      h.detect.gap = this.cfg(h).gap;
      h.detect.triple = this.cfg(h).gestures.triple !== 'none';
    }
    this.flushFx(true);
  }
  releaseAll() {
    for (const h of this.hands) this.silence(h);
    this.flushFx(true);
  }
  pause(on: boolean) {
    this.paused = on;
    if (on) this.releaseAll();
  }
  /** Gra od nowa to, co trwa: po zmianie brzmienia i na początku pętli. */
  renote() {
    for (const h of this.hands)
      if (h.note && !h.note.end) {
        this.end(h);
        this.begin(h, 0.4);
      }
  }
  center(side?: SideId) {
    for (const h of this.hands) if (!side || h.side === side) h.orient.center();
  }
  /** Pomiar błędu żyroskopu w spoczynku i nowy środek. */
  still(side: SideId) {
    const h = this.hand(side);
    this.silence(h);
    h.orient.calibrate();
  }
  /** Kalibracja krok po kroku. Na jej czas ta ręka milknie. */
  startCalibration(side: SideId) {
    const h = this.hand(side);
    if (!h.live) return null;
    this.silence(h);
    h.cal = new Calibrator(h.orient);
    h.cal.onChange = () => this.emit('change');
    this.emit('change');
    return h.cal;
  }
  stopCalibration(side: SideId) {
    this.hand(side).cal = null;
    this.emit('change');
  }
  /** Włącza albo wyłącza granie bez trzymania przycisku. Przy aktywacji „Cały czas” wycisza i przywraca. */
  setAlways(side: SideId, on: boolean) {
    const h = this.hand(side);
    const c = this.cfg(h);
    if (!h.live || c.role === 'drums' || h.orient.settling) return;
    if (c.activation === 'continuous') h.muted = !on;
    else h.always = on;
    h.latched = false;
    this.end(h); // także krótka nuta z pierwszych kliknięć
    h.active = false;
    if (on) this.turn(h, true);
    else {
      this.harmony();
      this.flushFx(true);
    }
    this.emit('always', { side, on });
    this.emit('change');
  }
  /** Czy kontroler gra bez trzymania przycisku. */
  isAlways(side: SideId) {
    const h = this.hand(side);
    return this.cfg(h).activation === 'continuous' ? h.live && !h.muted : h.always;
  }
  /** keep = krótka przerwa w danych: „Zawsze włączone” wraca razem z nimi. */
  private silence(h: Hand, keep = false) {
    this.end(h);
    h.active = h.latched = false;
    if (!keep && h.always) {
      h.always = false;
      this.emit('always', { side: h.side, on: false });
    }
    h.quietFrom = -1;
    h.hold = 0;
    this.harmony();
  }

  // --- przetwarzanie ---
  feed(side: SideId, samples: readonly ImuSample[]) {
    const h = this.hand(side);
    if (!samples.length) return;
    const now = this.host.now();
    h.seen = now;
    if (!h.live) return;
    for (const s of samples) this.sample(h, s);
    if (this.paused || h.orient.settling || h.cal) return;
    if (h.note && now - h.sent.t >= MOVE_GAP) this.move(h, now);
    this.harmony();
    this.flushFx();
  }
  private sample(h: Hand, s: ImuSample) {
    const c = this.cfg(h);
    const dt = h.sampleT === null ? 0.01 : clamp(s.t - h.sampleT, 0.001, 0.1);
    h.sampleT = s.t;
    const p = h.orient.update(s);
    const a = Math.abs(s.gx) > Math.abs(s.gy) ? s.gx : s.gy;
    const lead = Math.abs(s.gz) > Math.abs(a) ? s.gz : a;
    const was = h.button;
    h.button = s.button;
    if (h.cal) {
      h.cal.update(dt);
      if (!h.orient.settling) this.point(h, p, dt);
      return;
    }
    if (h.orient.settling) return;
    const found = h.detect.update(s.t, dt, p, lead, s.button);

    this.point(h, p, dt);
    if (this.paused) return;
    const shape = h.cut.update(s.t, dt, p);
    if (shape && !c.locks.includes('gestures')) this.host.trace(shape, h.side, !!h.note || h.extra.size > 0, s.button);
    if (s.button !== was) this.press(h, s.button);
    for (const g of found) this.gesture(h, g);
    this.byMotion(h, p.spin, s.t);
  }
  /** Położenie punktu i osie modulacji z bieżącej pozycji ręki. */
  private point(h: Hand, p: Pose, dt: number) {
    const c = this.cfg(h);
    const k = c.sens / c.range;
    let tx = ease(shape(p.tiltX * k, c.dead), c.curve);
    let ty = ease(shape(p.tiltY * k, c.dead), c.curve);
    if (c.swap) [tx, ty] = [ty, tx];
    if (c.invX) tx = -tx;
    if (c.invY) ty = -ty;
    const free = (k: Lock) => (c.locks.includes(k) ? 0 : 1);
    tx *= free('tiltX');
    ty *= free('tiltY');
    const ax = h.axes;
    h.fx.update(tx, p.spin, dt, c);
    h.fy.update(ty, p.spin, dt, c);
    ax.tiltX = h.fx.ahead(c.predict);
    ax.tiltY = h.fy.ahead(c.predict);
    const u = 1 - Math.exp(-dt / Math.max(0.0005, (c.smooth * 0.16) / (1 + p.spin / 90)));
    ax.twist += (shape((p.twist / 90) * c.sens, c.dead) * free('twist') - ax.twist) * u;
    ax.speed += (clamp(p.spin / 500) * free('speed') - ax.speed) * (1 - Math.exp(-dt / 0.08));
    const at = this.axis(h, 'x', 0);
    const up = this.axis(h, 'y', 0);
    h.x = clamp(0.5 + at * 0.5 * c.reach);
    h.y = clamp(0.5 + up * 0.5 * c.reach);
  }
  /** Suma przypisań prowadzących do jednego celu. Drugi kontroler liczy się, gdy gra albo sam jest włączony. */
  private axis(h: Hand, dst: string, none: number) {
    let v = none;
    for (const r of this.cfg(h).routes)
      if (r.dst === dst) {
        const o = r.from === 'self' ? h : this.other(h);
        if (o && (o === h || this.cfg(o).role === 'note' || o.active)) v += o.axes[r.src] * r.amt;
      }
    return clamp(v, -1, 1);
  }
  private other(h: Hand) {
    const on = this.hands.filter((x) => x !== h && x.live);
    return on.find((x) => x.index > h.index) ?? on[0];
  }
  private press(h: Hand, on: boolean) {
    const c = this.cfg(h);
    if (h.always && c.button === 'note') return;
    if (c.button !== 'note') {
      if (on) this.act(h, c.button);
      return;
    }
    if (c.role === 'drums') {
      if (on) this.strike(h, 0.8);
      return;
    }
    if (c.activation === 'hold') this.turn(h, on);
    else if (c.activation === 'toggle' && on) {
      h.latched = !h.latched;
      this.turn(h, h.latched);
    }
  }
  private byMotion(h: Hand, spin: number, t: number) {
    const c = this.cfg(h);
    if (c.role === 'drums') return;
    if (h.always || c.activation === 'continuous') {
      if (!h.active && !h.muted) this.turn(h, true);
    } else if (c.activation === 'motion') {
      if (spin > 70) {
        h.quietFrom = -1;
        if (!h.active) this.turn(h, true);
      } else if (h.active && spin < 25) {
        if (h.quietFrom < 0) h.quietFrom = t;
        else if (t - h.quietFrom > 0.25) this.turn(h, false);
      } else h.quietFrom = -1;
    }
  }
  private gesture(h: Hand, g: Detected) {
    const c = this.cfg(h);
    if (c.role === 'drums' && g.id === 'hit') return this.strike(h, g.force);
    if (g.id === 'hit') return;
    h.lastGesture = GESTURES[g.id];
    h.lastGestureAt = this.host.now();
    this.host.mark('motion.gesture', { side: h.side, id: g.id, force: Math.round(g.force * 100) / 100 });
    this.emit('gesture', { side: h.side, id: g.id });
    if (c.role !== 'drums' && c.activation === 'gesture' && g.id === c.trigger && !h.always) {
      this.end(h);
      h.active = true;
      this.begin(h, g.force, 0.7);
    }
    if (c.locks.includes('gestures') && g.id !== 'double' && g.id !== 'triple') return;
    if (c.gestures[g.id] === 'always' && STEPS.has(c.button)) return;
    this.act(h, c.gestures[g.id], g.force);
  }
  /** Akcja z własnego gestu. */
  run(side: SideId, a: Action, name: string) {
    const h = this.hand(side);
    h.lastGesture = name;
    h.lastGestureAt = this.host.now();
    this.host.mark('motion.gesture', { side, id: 'custom', name });
    this.act(h, a);
  }
  private act(h: Hand, a: Action, force = 1) {
    if (a === 'none') return;
    if (a === 'fx') {
      this.burst = 0.5 + 0.5 * force;
      this.burstUntil = this.host.now() + 1.1;
      this.flushFx(true);
    } else if (a === 'accent') {
      if (h.note && !h.note.end) {
        this.end(h);
        this.begin(h, 1);
      }
    } else if (a === 'hit') {
      if (h.note && !h.note.end) return; // trzymanej nuty nie przerywa
      this.end(h);
      h.active = true;
      this.begin(h, force, 0.5);
    } else if (a === 'center') this.center(h.side);
    else if (a === 'always') this.setAlways(h.side, !this.isAlways(h.side));
    else this.host.action(a, h.side);
  }

  // --- nuty ---
  private turn(h: Hand, on: boolean) {
    if (h.active === on) return;
    h.active = on;
    if (this.cfg(h).role === 'note') {
      if (on) this.begin(h, h.axes.speed);
      else this.end(h);
    }
    this.harmony();
    this.flushFx(true);
  }
  private mod(h: Hand): Mod {
    const c = this.cfg(h);
    const v = (d: string) => this.axis(h, d, 0);
    const has = (d: string) => c.routes.some((r) => r.dst === d);
    const m: Mod = { gain: c.vol * clamp(1 + v('gain'), 0, 1.6), pan: c.pan + v('pan') };
    if (has('pitch') || has('detune')) m.pitch = v('pitch') * 12 + v('detune');
    if (has('cut')) m.cut = v('cut') * 3;
    if (has('res')) m.res = Math.max(0, v('res')) * 14;
    if (has('vib')) m.vib = Math.max(0, v('vib')) * 70;
    if (has('fm')) m.fm = Math.max(0, v('fm')) * 4;
    if (has('morph')) m.morph = v('morph') * 0.5;
    if (has('tint')) m.tint = v('tint') * 0.5;
    return m;
  }
  private event(h: Hand, type: GestureEvent['type'], n: Note, speed: number): GestureEvent {
    return {
      type,
      id: n.id,
      src: 'live',
      lane: 'm' + h.side,
      label: h.name + ' kontroler',
      ctl: h.side,
      finger: h.index,
      x: h.x,
      y: h.y,
      speed,
      swirl: 0,
      press: 0,
      mod: { ...this.mod(h), ...n.mod }
    };
  }
  private begin(h: Hand, force: number, length = 0, sound = this.cfg(h).sound, mod: Partial<Mod> = {}) {
    const now = this.host.now();
    const n: Note = { id: `m${h.side}${this.seq++}`, end: length ? now + length : 0, mod };
    const p = this.host.program(this.cfg(h), sound);
    h.note = n;
    const { chord } = this.cfg(h);
    h.chord = chord === 'twist' ? (h.axes.twist < -0.2 ? 'sus' : h.axes.twist > 0.2 ? 'seventh' : 'triad') : chord;
    h.sent = { t: now, x: h.x, y: h.y, speed: clamp(force) };
    this.host.input({ ...this.event(h, 'down', n, clamp(force)), prog: p.prog, follow: p.follow });
  }
  private move(h: Hand, now: number) {
    const s = h.sent;
    const dt = Math.max(0.004, now - s.t);
    const v = Math.hypot(h.x - s.x, h.y - s.y) / dt;
    s.speed += (clamp(v / 1.6) - s.speed) * (1 - Math.exp(-dt / 0.05));
    Object.assign(s, { t: now, x: h.x, y: h.y });
    this.host.input(this.event(h, 'move', h.note!, s.speed));
  }
  private end(h: Hand) {
    const n = h.note;
    if (!n) return;
    h.note = null;
    this.host.input(this.event(h, 'up', n, 0));
  }
  /** Uderzenie w bęben: przechył wybiera jeden z trzech, siła ruchu głośność. */
  private strike(h: Hand, force: number) {
    const c = this.cfg(h);
    const tx = h.axes.tiltX;
    const i = tx < -0.35 ? 0 : tx > 0.35 ? 2 : 1;
    this.end(h);
    h.active = true;
    this.begin(h, force, 0.12, 'i:' + c.kit[i], { gain: c.vol * (0.35 + 0.9 * force), pan: c.pan + (i - 1) * 0.2 });
    this.host.mark('motion.hit', { side: h.side, drum: c.kit[i], force: Math.round(force * 100) / 100 });
  }
  /** Głosy harmonii drugiej ręki. Idą za punktem melodii, a przechył wybiera interwał. */
  private harmony() {
    const now = this.host.now();
    const due = now - this.harmonyAt >= MOVE_GAP;
    if (due) this.harmonyAt = now;
    for (const h of this.hands) {
      const c = this.cfg(h);
      // harmonia dokłada głosy do melodii drugiej ręki, a akord do własnej nuty
      const own = c.role === 'note';
      const lead = own
        ? h.note
          ? h
          : undefined
        : this.hands.find((x) => x !== h && x.note && this.cfg(x).role === 'note');
      const on = (own || (c.role === 'harmony' && h.active)) && h.live && lead && !this.paused;
      const t = h.axes.tiltX;
      const want: readonly number[] = !on
        ? []
        : own
          ? h.chord === 'none'
            ? []
            : this.host.chord(this.host.program(c, c.sound).prog, h.chord)
          : t < -0.45
            ? [2]
            : t < 0.1
              ? [4]
              : t < 0.55
                ? [2, 4]
                : [7];
      for (const [d, n] of h.extra)
        if (!want.includes(d)) {
          h.extra.delete(d);
          this.host.input({ ...this.event(h, 'up', n, 0) });
        }
      if (!lead) continue;
      for (const d of want) {
        if (h.extra.has(d) && !due) continue;
        const p = this.host.program(c, c.sound);
        const old = h.extra.get(d);
        const n: Note = old ?? { id: `m${h.side}${this.seq++}h`, end: 0, mod: {} };
        n.mod = { pitch: this.host.interval(p.prog, lead.x, d) + (own ? (this.mod(h).pitch ?? 0) : 0) };
        const ev = {
          ...this.event(h, old ? 'move' : 'down', n, lead.sent.speed),
          x: lead.x,
          y: lead.y,
          finger: h.index + d
        };
        if (!old) {
          h.extra.set(d, n);
          this.host.input({ ...ev, prog: p.prog, follow: p.follow });
        } else this.host.input(ev);
      }
    }
  }

  // --- efekty ---
  private flushFx(force = false) {
    const now = this.host.now();
    if (!force && now - this.fxAt < FX_GAP) return;
    const mods: FxMod[] = [];
    if (!this.paused)
      for (const h of this.hands) {
        if (!h.live || !h.active || h.orient.settling) continue;
        for (const r of this.cfg(h).routes) {
          if (!r.dst.startsWith('fx.') && r.dst !== 'vis.size') continue;
          const o = r.from === 'self' ? h : this.other(h);
          if (o) mods.push({ dst: r.dst, u: clamp(o.axes[r.src] * r.amt, -1, 1) });
        }
      }
    const burst = now < this.burstUntil && !this.paused ? this.burst : 0;
    if (!mods.length && !burst && !this.fxOn) return;
    this.fxAt = now;
    this.fxOn = mods.length > 0 || burst > 0;
    this.host.fx(mods, burst);
  }
  /** Wołane z głównego zegara: kończy krótkie nuty i pilnuje, żeby nic nie zawisło bez danych. */
  tick() {
    const now = this.host.now();
    for (const h of this.hands) {
      if (h.note?.end && now >= h.note.end) {
        this.end(h);
        h.active = false;
      }
      if (h.live && now - h.seen > STALL && (h.active || h.note || h.extra.size)) {
        this.silence(h, true);
        h.button = false; // przycisk trzymany po powrocie danych zagra od nowa
        this.flushFx(true);
      }
    }
    if (this.burstUntil > 0 && now >= this.burstUntil) {
      this.burstUntil = -9;
      this.flushFx(true);
    }
  }
}
