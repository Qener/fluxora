import type { FluxoraCore } from './core.ts';
import type { Program } from './types.ts';
import { clamp, lerp, pick, rnd } from './util.ts';
import { perfOf } from './sound.ts';
import { INSET } from './mapping.ts';
// Auto Player: gra "palcami-duchami" przez to samo wejście co człowiek, więc obraz i dźwięk powstają identycznie.

const PROG = [
  [0, 5, 3, 4],
  [0, 3, 5, 4],
  [0, 2, 5, 3],
  [0, 4, 5, 3]
];

interface GhostInit {
  x0: number;
  x1?: number;
  y0: number;
  ax: number;
  ay: number;
  rate: number;
  b0?: number;
  end: number;
}
interface Ghost extends GhostInit {
  id: string;
  x: number;
  y: number;
  sp: number;
  ph: number;
  prog: Program;
}

export class AutoPlayer {
  private c: FluxoraCore;
  on = false;
  relax = false;
  private v: Ghost[] = [];
  private seq = 0;
  private chord = 0;
  private seqc: number[] = [];
  private nextPad = 0;
  private nextMel = 0;
  private deg = 4;
  private root = 0;

  constructor(core: FluxoraCore) {
    this.c = core;
    this.on = false;
    this.relax = false;
    this.v = [];
    this.seq = 0;
  }
  start(relax = false) {
    this.stop();
    this.on = true;
    this.relax = relax;
    const b = this.c.transport.beat;
    this.chord = 0;
    this.seqc = pick(PROG);
    this.nextPad = b;
    this.nextMel = b + (relax ? 2 : 1);
    this.deg = 4;
  }
  stop() {
    this.on = false;
    for (const v of this.v) this.send('up', v);
    this.v = [];
  }
  send(type: 'down' | 'move' | 'up', v: Ghost, t?: number) {
    this.c.input({
      type,
      id: v.id,
      src: 'auto',
      lane: 'auto',
      prog: v.prog,
      x: v.x,
      y: v.y,
      speed: v.sp,
      swirl: 0,
      press: 0,
      t
    });
  }
  add(o: GhostInit) {
    const v: Ghost = {
      x: o.x0,
      y: clamp(o.y0, 0.08, 0.92),
      id: 'A' + this.seq++,
      sp: 0,
      ph: rnd(6),
      prog: this.c.settings.prog,
      ...o
    };
    this.v.push(v);
    this.send('down', v);
  }
  tick() {
    if (!this.on) return;
    const c = this.c,
      b = c.transport.beat,
      pr = c.settings.prog,
      M = c.mapping,
      N = M.degrees(pr),
      n = M.scale(pr).length,
      R = this.relax;
    if (b >= this.nextPad) {
      const len = R ? 12 : 8,
        root = this.seqc[this.chord++ % 4] % n;
      this.nextPad += len;
      if (this.chord % 8 === 0) this.seqc = pick(PROG);
      this.root = root;
      for (const k of perfOf(pr).gate ? [0] : [0, n > 5 ? 4 : 3]) {
        const d = root + k;
        if (d <= N)
          this.add({
            x0: M.xOf(d, pr),
            y0: rnd(0.22, 0.42),
            ax: 0.006,
            ay: 0.1,
            rate: 0.22,
            end: b + len * (pr.patch.r > 1.5 ? 0.8 : 0.97)
          });
      }
    }
    if (b >= this.nextMel) {
      const step = R ? pick([2, 3, 4]) : pick(perfOf(pr).gate ? [2, 2, 4] : [0.5, 1, 1, 1.5, 2, 2]);
      this.nextMel += step;
      if (Math.random() < (R ? 0.7 : 0.78)) {
        const tones = [0, 2, 4].map((k) => ((this.root || 0) + k) % n);
        this.deg = clamp(this.deg + pick([-2, -1, -1, 1, 1, 2, 3]), Math.floor(n * 0.6), N);
        if (Math.random() < 0.45) {
          let best = this.deg;
          for (let k = 0; k < 4; k++)
            for (const s of [1, -1])
              if (best === this.deg && tones.includes((this.deg + s * k + n) % n)) best = this.deg + s * k;
          this.deg = clamp(best, 0, N);
        }
        const slide = Math.random() < 0.3 ? clamp(this.deg + pick([-2, -1, 1, 2]), 0, N) : this.deg;
        this.add({
          x0: M.xOf(this.deg, pr),
          x1: M.xOf(slide, pr),
          y0: rnd(0.4, 0.85),
          ax: 0.004,
          ay: rnd(0.04, 0.16),
          rate: rnd(0.5, 1.6),
          b0: b,
          end: b + Math.max(0.4, step * rnd(0.6, 1))
        });
      }
    }
    this.v = this.v.filter((v) => {
      if (b >= v.end) {
        this.send('up', v);
        return false;
      }
      const px = v.x,
        py = v.y,
        u = v.b0 ? clamp(((b - v.b0) / (v.end - v.b0)) * 1.6 - 0.4) : 0,
        e = u * u * (3 - 2 * u),
        s = b * v.rate + v.ph;
      v.x = clamp(lerp(v.x0, v.x1 ?? v.x0, e) + Math.sin(s * 1.3) * v.ax, INSET * 0.5, 1 - INSET * 0.5);
      v.y = clamp(v.y0 + Math.sin(s) * v.ay, 0.05, 0.95);
      v.sp += (clamp(Math.hypot(v.x - px, v.y - py) / 0.025 / 1.6) - v.sp) * 0.2;
      this.send('move', v);
      return true;
    });
  }
}
