import type { GestureEvent } from './types.ts';

// Uderzanie nut: przejście palca na sąsiednią nutę kończy bieżącą i zaczyna nową.
// Czysta logika bez DOM i Web Audio, żeby dało się ją sprawdzić testem.

/** Stopień skali najbliższy x, z histerezą: palec na granicy dwóch nut nie przełącza ich w kółko. */
export function degree(xs: readonly number[], x: number, cur = -1) {
  let best = 0;
  let min = Infinity;
  for (let i = 0; i < xs.length; i++) {
    const v = Math.abs(xs[i] - x);
    if (v < min) {
      min = v;
      best = i;
    }
  }
  if (cur < 0 || cur >= xs.length || best === cur) return best;
  const gap = Math.abs(xs[best] - xs[cur]) / Math.max(1, Math.abs(best - cur));
  return Math.abs(xs[cur] - x) - min > gap * 0.2 ? best : cur;
}
interface Split {
  id: string;
  d: number;
  n: number;
  xs: readonly number[];
}
export class Strum {
  private split = new Map<string, Split>();
  /**
   * on: czy ten gest dzielić; xs: położenia nut na ekranie. Zwraca zdarzenia do przekazania dalej:
   * nowa nuta dostaje id gestu z przyrostkiem ~1, ~2…, a jej zakończenie przychodzi przed początkiem następnej.
   */
  feed(ev: GestureEvent, on: boolean, xs: () => readonly number[]): GestureEvent[] {
    if (ev.type === 'down') {
      if (on) {
        const g = xs();
        if (g.length > 1) this.split.set(ev.id, { id: ev.id, d: degree(g, ev.x), n: 0, xs: g });
      }
      return [ev];
    }
    const s = this.split.get(ev.id);
    if (!s) return [ev];
    if (ev.type === 'up') {
      this.split.delete(ev.id);
      return [{ ...ev, id: s.id }];
    }
    const d = degree(s.xs, ev.x, s.d);
    if (d === s.d) return [{ ...ev, id: s.id }];
    const old = s.id;
    s.d = d;
    s.id = ev.id + '~' + ++s.n;
    return [
      { ...ev, id: old, type: 'up' },
      { ...ev, id: s.id, type: 'down', speed: Math.max(ev.speed, 0.5) }
    ];
  }
  /** Zakończ wszystko (pauza, zmiana brzmienia). */
  clear() {
    this.split.clear();
  }
}
