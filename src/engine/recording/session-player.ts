import type { FluxoraCore } from '../core.ts';
import type { TimelineItem, TimelineNote } from './model.ts';
import type { GestureEvent, Scene, Session } from '../types.ts';
import { Emitter } from '../util.ts';
import { audible, loopLength, sceneAt, timeline, toEvent } from './model.ts';
// Session Player: odgrywa ścieżki gestów na żywym silniku. Instrumenty, poziomy i wyciszenia działają od razu.

export class SessionPlayer extends Emitter<{ change: void; end: void; seek: void }> {
  s: Session | null = null;
  state: 'stop' | 'play' | 'pause' = 'stop';
  loop = false;
  /** Dogrywanie poza końcem sesji. */
  endless = false;
  pos = 0;
  len = 0;
  open = new Map<string, GestureEvent>();
  private c: FluxoraCore;
  private q: TimelineItem[] = [];
  private i = 0;
  private t0 = 0;
  private wrapped = false;
  private scene: Scene | null = null;

  constructor(core: FluxoraCore) {
    super();
    this.c = core;
    this.state = 'stop';
    this.loop = false;
    this.pos = 0;
    this.open = new Map();
    this.endless = false;
  }
  load(s: Session) {
    if (this.s === s) return;
    this.stop();
    this.s = s;
    this.q = timeline(s);
    this.emit('change');
  }
  refresh() {
    if (!this.s) return;
    this.q = timeline(this.s);
    const p = this.time() + (this.state === 'play' ? 0.05 : 0);
    this.len = loopLength(this.s);
    this.i = this.q.findIndex((x) => x.t > p);
    if (this.i < 0) this.i = this.q.length;
    for (const [id, e] of this.open) if (!this.s.tracks.some((t) => t.id === e.lane)) this.close(id);
    this.mix();
  }
  now() {
    return this.c.transport.clock();
  }
  time(t?: number) {
    return this.state === 'play' ? Math.max(0, this.at(t)) : this.pos;
  }
  at(t?: number) {
    const p = (t || this.now()) - this.t0;
    return p < 0 && this.wrapped ? p + this.len : p;
  }
  play(from = this.pos) {
    const s = this.s;
    if (!s || !this.c.audio) return;
    if (this.state === 'play') this.halt();
    const c = this.c;
    if (c.looper.state === 'play') c.looper.stop();
    this.len = loopLength(s);
    if (from >= s.dur - 0.02) from = 0;
    this.t0 = this.now() + 0.08 - from;
    this.wrapped = false;
    this.i = 0;
    let scene: Scene | null = null;
    const open = new Map<string, TimelineNote>();
    for (; this.i < this.q.length && this.q[this.i].t < from; this.i++) {
      const x = this.q[this.i];
      if (x.a) scene = sceneAt(s, scene, x.a);
      else if (x.k === 'u') open.delete(x.id);
      else open.set(x.id, x);
    } // "pościg": stan sprzed miejsca startu
    for (let x = this.q[this.i]; x?.a && x.t <= from; x = this.q[++this.i]) scene = sceneAt(s, scene, x.a);
    this.scene = scene;
    c.setScene(scene);
    c.transport.origin = this.t0 - (s.beat0 * 60) / c.transport.bpm;
    c.transport.resync();
    if (c.auto.on) c.auto.start(c.auto.relax);
    this.state = 'play';
    this.mix();
    for (const x of open.values()) this.fire({ ...x, k: 'd' }, this.t0 + from);
    this.emit('change');
  }
  private fire(x: TimelineNote, t: number) {
    const s = this.s!;
    if (!audible(s, x.tr)) {
      if (this.open.has(x.id)) this.close(x.id);
      return;
    }
    if (x.k !== 'u' && !this.open.has(x.id)) x = { ...x, k: 'd' };
    const e = toEvent(x, s);
    if (x.k === 'u') {
      if (!this.open.delete(x.id)) return;
    } else this.open.set(x.id, e);
    this.c.input({ ...e, t });
  }
  close(id: string) {
    const e = this.open.get(id);
    if (!e) return;
    this.open.delete(id);
    this.c.input({ ...e, type: 'up' });
  }
  mix() {
    const a = this.c.audio,
      s = this.s;
    if (!s) return;
    if (a) for (const t of s.tracks) a.laneGain(t.id, t.gain);
    for (const [id, e] of this.open) {
      const t = s.tracks.find((t) => t.id === e.lane);
      if (t && !audible(s, t)) this.close(id);
    }
  }
  halt() {
    for (const id of [...this.open.keys()]) this.close(id);
  }
  pause() {
    if (this.state !== 'play' || !this.s) return;
    this.pos = Math.min(this.time(), this.s.dur);
    this.state = 'pause';
    this.halt();
    this.emit('change');
  }
  seek(t: number) {
    if (!this.s) return;
    this.pos = Math.max(0, Math.min(t, this.s.dur));
    if (this.state === 'play') this.play(this.pos);
    this.emit('seek');
  }
  stop() {
    if (this.state === 'stop') return;
    this.state = 'stop';
    this.pos = 0;
    this.halt();
    this.c.setScene(null);
    const ids = new Set(this.s?.tracks.map((t) => t.id));
    this.c.audio?.dropChannels((k: string) => ids.has(k));
    this.emit('change');
  }
  tick() {
    const s = this.s;
    if (this.state !== 'play' || !s) return;
    for (;;) {
      const h = this.now() + 0.05 - this.t0;
      if (h > 1) this.wrapped = false;
      while (this.i < this.q.length && this.q[this.i].t <= h) {
        const x = this.q[this.i++];
        if (x.a) {
          this.scene = sceneAt(s, this.scene, x.a);
          this.c.setScene(this.scene);
        } else this.fire(x, this.t0 + x.t);
      }
      if (this.loop && h >= this.len && this.i >= this.q.length) {
        this.halt();
        this.t0 += this.len;
        this.i = 0;
        this.wrapped = true;
        continue;
      }
      break;
    }
    if (!this.loop && !this.endless && this.at() > s.dur + 0.05) {
      this.emit('end');
      this.stop();
    }
  }
}
