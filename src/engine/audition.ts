import type { FluxoraCore } from './core.ts';
import { perfOf } from './sound.ts';
import type { Program } from './types.ts';
import { clamp } from './util.ts';

// Podgląd na żywo: po każdej zmianie gra krótką frazę bieżącym brzmieniem przez główny silnik,
// więc słychać prawdziwy efekt i widać go w wybranym obrazie. Gest ma źródło „play”: nie trafia do nagrania ani loopera.

interface Note {
  id: string;
  x: number;
  x1: number;
  y: number;
  t: number;
  end: number;
  next: number;
}
export class Audition {
  private c: FluxoraCore;
  private note: Note | null = null;
  private left = 0;
  private i = 0;
  private seq = 0;
  /** Wysokość na ekranie (0–1 od dołu), na której widać smugę nad otwartym menu. */
  y = 0.7;

  constructor(core: FluxoraCore) {
    this.c = core;
  }
  get on() {
    return this.left > 0 || this.note !== null;
  }
  /** fresh = nowe brzmienie: zaczyna frazę od początku. Bez tego (ruch suwaka) tylko ją przedłuża. */
  play(fresh: boolean) {
    const a = this.c.audio;
    if (!a || this.c.frozen) return;
    if (fresh) {
      this.stop();
      this.i = 0;
    }
    this.left = Math.max(this.left, 4);
  }
  stop() {
    this.left = 0;
    if (this.note) this.send('up', this.note, this.note.x);
    this.note = null;
  }
  tick() {
    const ac = this.c.audio?.ac;
    if (!ac || !this.on) return;
    const t = ac.currentTime;
    const n = this.note;
    if (n) {
      if (t >= n.end) {
        this.send('up', n, n.x1);
        this.note = null;
      } else {
        const u = clamp((t - n.t) / (n.end - n.t));
        this.send('move', n, n.x + (n.x1 - n.x) * u * u * (3 - 2 * u), u);
      }
    } else if (this.left > 0) {
      this.left--;
      this.start(t);
    }
  }
  private start(t: number) {
    const pr = this.c.settings.prog;
    const { x, x1, len } = this.shape(pr);
    const low = pr.layers?.some((l) => l.zone === 'low' && !l.mute) && this.i % 2 === 1;
    this.note = { id: 'P' + this.seq++, x, x1, y: low ? 0.3 : this.y, t, end: t + len, next: 0 };
    this.send('down', this.note, x);
    this.i++;
  }
  /** Fraza pasuje do sposobu gry: pulsy trzymają nutę, ślizgi suną, reszta gra akord nuta po nucie. */
  private shape(pr: Program) {
    const M = this.c.mapping;
    const f = perfOf(pr);
    const k = this.i % 4;
    if (f.gate) {
      const x = [0.3, 0.6, 0.45, 0.7][k];
      return { x, x1: x, len: 1.1 };
    }
    if (f.strum || f.snap < 0.5) return k % 2 ? { x: 0.75, x1: 0.35, len: 0.9 } : { x: 0.25, x1: 0.75, len: 0.9 };
    const n = M.scale(pr).length;
    const N = M.degrees(pr);
    const base = Math.min(n, Math.max(0, N - n));
    const d = clamp(base + [0, 2, 4, n][k], 0, N);
    const x = M.xOf(d, pr);
    const slow = Math.max(...(pr.layers ?? []).filter((l) => !l.mute).map((l) => l.patch.a * l.att), 0) + f.att;
    return { x, x1: x, len: clamp(slow * 1.4, 0.28, 1.3) * (k === 3 ? 1.6 : 1) };
  }
  private send(type: 'down' | 'move' | 'up', n: Note, x: number, u = 0) {
    this.c.input({
      type,
      id: n.id,
      src: 'play',
      lane: 'preview',
      finger: this.i % 4,
      x,
      y: n.y + Math.sin(u * 6) * 0.02,
      speed: 0.35,
      swirl: 0,
      press: 0
    });
  }
}
