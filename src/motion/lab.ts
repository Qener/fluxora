import { Emitter } from '../engine/util.ts';
import type { KeyValueStorage } from '../engine/types.ts';
import { type Action, ACTIONS, type SideId } from './config.ts';
import type { Pose } from './fusion.ts';

// Gesture Lab: własne gesty. Ruch od ruszenia do zatrzymania ręki jest śladem: kolejnymi przechyleniami i obrotem.
// Ślad jest sprowadzany do stałej liczby punktów i rozmiaru, a podobieństwo liczy DTW,
// dlatego ten sam kształt można narysować wolniej, szybciej, większy lub mniejszy.

const POINTS = 32;
/** Dopuszczalne przesunięcie w czasie przy porównaniu, w punktach. */
const WARP = 5;
export const MAX_GESTURES = 8;
export const MIN_SAMPLES = 3;
export const MAX_SAMPLES = 6;

/** Kiedy gest może się uruchomić. */
export const WHEN = {
  idle: 'Gdy nie gram',
  button: 'Z przyciskiem',
  any: 'Zawsze'
} as const;
export type When = keyof typeof WHEN;
export interface Trace {
  /** POINTS × 3 liczby: na boki, przód–tył, obrót. Średnia 0, średnie odchylenie 1. */
  p: number[];
  /** Rozmiar ruchu w stopniach i czas w sekundach. */
  size: number;
  dur: number;
}
export interface CustomGesture {
  id: string;
  name: string;
  action: Action;
  when: When;
  /** 0 = tylko bardzo podobny ruch, 1 = luźno. */
  sens: number;
  samples: Trace[];
}
export interface Match {
  id: string;
  name: string;
  /** Podobieństwo w procentach, 100 = identyczny. */
  score: number;
  ok: boolean;
}

/** Punkty [t, x, y, z] → ślad o stałej długości. null, gdy ruch był za mały. */
export function trace(raw: readonly (readonly [number, number, number, number])[]): Trace | null {
  if (raw.length < 6) return null;
  const t0 = raw[0][0];
  const dur = raw[raw.length - 1][0] - t0;
  if (dur <= 0) return null;
  const p = new Array<number>(POINTS * 3);
  let j = 0;
  for (let i = 0; i < POINTS; i++) {
    const t = t0 + (dur * i) / (POINTS - 1);
    while (j < raw.length - 2 && raw[j + 1][0] < t) j++;
    const a = raw[j];
    const b = raw[j + 1];
    const u = Math.max(0, Math.min(1, (t - a[0]) / Math.max(1e-6, b[0] - a[0])));
    for (let k = 0; k < 3; k++) p[i * 3 + k] = a[k + 1] + (b[k + 1] - a[k + 1]) * u;
  }
  let power = 0;
  for (let k = 0; k < 3; k++) {
    let m = 0;
    for (let i = 0; i < POINTS; i++) m += p[i * 3 + k] / POINTS;
    for (let i = 0; i < POINTS; i++) power += (p[i * 3 + k] -= m) ** 2 / POINTS;
  }
  const size = Math.sqrt(power);
  if (size < 6) return null;
  for (let i = 0; i < p.length; i++) p[i] = Math.round((p[i] / size) * 1e3) / 1e3;
  return { p, size, dur };
}
/** Odległość DTW na punkt: 0 = ten sam ślad, około 1 = zupełnie inny. */
export function distance(a: Trace, b: Trace) {
  let prev = new Float64Array(POINTS + 1).fill(Infinity);
  prev[0] = 0;
  for (let i = 1; i <= POINTS; i++) {
    const row = new Float64Array(POINTS + 1).fill(Infinity);
    for (let j = Math.max(1, i - WARP); j <= Math.min(POINTS, i + WARP); j++) {
      let d = 0;
      for (let k = 0; k < 3; k++) d += (a.p[(i - 1) * 3 + k] - b.p[(j - 1) * 3 + k]) ** 2;
      row[j] = Math.sqrt(d) + Math.min(prev[j], row[j - 1], prev[j - 1]);
    }
    prev = row;
  }
  return prev[POINTS] / POINTS;
}
/** Próg gestu: wynika z tego, jak bardzo różnią się od siebie nagrane powtórzenia. */
export function tolerance(g: CustomGesture) {
  let spread = 0;
  for (let i = 0; i < g.samples.length; i++)
    for (let j = i + 1; j < g.samples.length; j++) spread = Math.max(spread, distance(g.samples[i], g.samples[j]));
  return Math.max(0.16, Math.min(0.42, spread * 1.25)) * (0.6 + 0.8 * g.sens);
}

/** Wycina ruchy: od ruszenia do zatrzymania. */
export class Segmenter {
  private buf: [number, number, number, number][] = [];
  private moving = false;
  private calm = 0;

  reset() {
    this.buf = [];
    this.moving = false;
    this.calm = 0;
  }
  get busy() {
    return this.moving;
  }
  update(t: number, dt: number, p: Pose): Trace | null {
    this.buf.push([t, p.tiltX, p.tiltY, p.twist]);
    if (!this.moving) {
      while (this.buf.length > 1 && t - this.buf[0][0] > 0.1) this.buf.shift();
      if (p.spin > 85) {
        this.moving = true;
        this.calm = 0;
      }
      return null;
    }
    this.calm = p.spin < 45 ? this.calm + dt : 0;
    const long = t - this.buf[0][0] > 3;
    if (this.calm < 0.16 && !long) return null;
    const raw = this.buf.filter((x) => x[0] <= t - this.calm + 0.04);
    this.reset();
    // ponad trzy sekundy bez zatrzymania to granie, nie gest
    return !long && raw[raw.length - 1][0] - raw[0][0] > 0.25 ? trace(raw) : null;
  }
}

const validTrace = (x: Trace) =>
  Array.isArray(x?.p) && x.p.length === POINTS * 3 && x.p.every(Number.isFinite) && x.size > 0 && x.dur > 0;

export class GestureLab extends Emitter<{ change: void; match: { g: CustomGesture; side: SideId; score: number } }> {
  list: CustomGesture[];
  /** Gest, do którego trafi następny ruch. */
  recording: string | null = null;
  /** Próba bez wykonywania akcji. */
  testing = false;
  last: Match | null = null;
  /** Ostatni ślad, do narysowania. */
  seen: Trace | null = null;
  private store: KeyValueStorage;
  private quietUntil = -9;

  constructor(store: KeyValueStorage) {
    super();
    this.store = store;
    const raw = store.get<CustomGesture[]>('motion.gestures', []);
    this.list = (Array.isArray(raw) ? raw : [])
      .filter((g) => g && typeof g.id === 'string' && Array.isArray(g.samples))
      .slice(0, MAX_GESTURES)
      .map((g) => ({
        id: g.id,
        name: String(g.name ?? 'Gest').slice(0, 24),
        action: Object.hasOwn(ACTIONS, g.action) ? g.action : 'none',
        when: Object.hasOwn(WHEN, g.when) ? g.when : 'idle',
        sens: typeof g.sens === 'number' ? Math.max(0, Math.min(1, g.sens)) : 0.5,
        samples: g.samples.filter(validTrace).slice(0, MAX_SAMPLES)
      }));
  }
  private save() {
    this.store.set('motion.gestures', this.list);
    this.emit('change');
  }
  get(id: string | null) {
    return this.list.find((g) => g.id === id);
  }
  ready(g: CustomGesture) {
    return g.samples.length >= MIN_SAMPLES;
  }
  create(name: string) {
    if (this.list.length >= MAX_GESTURES) return null;
    const g: CustomGesture = {
      id: 'g' + Date.now().toString(36) + this.list.length,
      name: name.trim().slice(0, 24) || 'Gest ' + (this.list.length + 1),
      action: 'fx',
      when: 'idle',
      sens: 0.5,
      samples: []
    };
    this.list = [...this.list, g];
    this.save();
    return g;
  }
  edit(id: string, o: Partial<Omit<CustomGesture, 'id' | 'samples'>>) {
    this.list = this.list.map((g) => (g.id === id ? { ...g, ...o } : g));
    this.save();
  }
  remove(id: string) {
    if (this.recording === id) this.recording = null;
    this.list = this.list.filter((g) => g.id !== id);
    this.save();
  }
  clear(id: string) {
    this.list = this.list.map((g) => (g.id === id ? { ...g, samples: [] } : g));
    this.save();
  }
  capture(id: string | null) {
    this.recording = id;
    this.testing = false;
    this.seen = null;
    this.emit('change');
  }
  test(on: boolean) {
    this.testing = on;
    this.recording = null;
    this.last = null;
    this.emit('change');
  }
  /** Najbliższy gest. `ok`, gdy mieści się w progu i wyraźnie wygrywa z pozostałymi. */
  match(x: Trace, from = this.list): (Match & { g: CustomGesture }) | null {
    const found = from
      .filter((g) => this.ready(g))
      .map((g) => ({ g, d: Math.min(...g.samples.map((s) => distance(x, s))), limit: tolerance(g) }))
      .sort((a, b) => a.d / a.limit - b.d / b.limit);
    const best = found[0];
    if (!best) return null;
    const size = best.g.samples.reduce((a, s) => a + s.size, 0) / best.g.samples.length;
    const ok = best.d < best.limit && x.size > size * 0.45 && (!found[1] || found[1].d > best.d * 1.2);
    return { id: best.g.id, name: best.g.name, score: Math.round(Math.max(0, 1 - best.d) * 100), ok, g: best.g };
  }
  /** Skończony ruch ręki. `playing`: czy kontroler właśnie grał; `button`: czy przycisk był wciśnięty. */
  take(x: Trace, side: SideId, now: number, playing: boolean, button: boolean) {
    this.seen = x;
    const rec = this.get(this.recording);
    if (rec) {
      if (rec.samples.length < MAX_SAMPLES) {
        this.list = this.list.map((g) => (g === rec ? { ...g, samples: [...g.samples, x] } : g));
        if (rec.samples.length + 1 >= MAX_SAMPLES) this.recording = null;
        this.save();
      }
      return;
    }
    if (this.testing) {
      this.last = this.match(x) ?? { id: '', name: '', score: 0, ok: false };
      this.emit('change');
      return;
    }
    if (now < this.quietUntil) return;
    const able = this.list.filter(
      (g) => g.action !== 'none' && (g.when === 'any' || (g.when === 'button' ? button : !playing))
    );
    const m = able.length ? this.match(x, able) : null;
    if (!m?.ok) return;
    this.quietUntil = now + 0.7;
    this.emit('match', { g: m.g, side, score: m.score });
  }
}
