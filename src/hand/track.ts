import { clamp } from '../engine/util.ts';

// Od punktów dłoni do ruchu: kto jest kim między klatkami, gdzie jest dłoń i czy jest otwarta.
// Czysta matematyka, bez DOM i bez MediaPipe, więc całość sprawdzają testy.

export type P3 = readonly [x: number, y: number, z: number];
/** Jedna dłoń z modelu. Obraz: 0–1, x w prawo, y w dół. Świat: metry, środek w dłoni. */
export interface RawHand {
  score: number;
  image: P3[];
  world: P3[];
}
export interface Frame {
  /** Chwila zrobienia klatki w sekundach. */
  t: number;
  /** Szerokość obrazu podzielona przez wysokość. */
  aspect: number;
  hands: RawHand[];
}
export interface TrackConfig {
  /** Ile dłoni śledzić. */
  hands: 1 | 2;
  /** Jaka część obrazu z aparatu odpowiada całemu ekranowi. */
  reach: number;
  /** 0 = natychmiast, 1 = bardzo gładko. */
  smooth: number;
}

/** Filtr One Euro: gładki, gdy dłoń stoi, i szybki, gdy się rusza. */
export class OneEuro {
  value = 0;
  /** Prędkość na sekundę. */
  speed = 0;
  private t = -1;
  private min: number;
  private beta: number;
  constructor(min: number, beta: number) {
    this.min = min;
    this.beta = beta;
  }
  next(v: number, t: number, ease = 1) {
    if (this.t < 0) {
      this.t = t;
      return (this.value = v);
    }
    const dt = clamp(t - this.t, 0.001, 0.2);
    this.t = t;
    const a = (cut: number) => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
    this.speed += a(1.5) * ((v - this.value) / dt - this.speed);
    this.value += a((this.min + this.beta * Math.abs(this.speed)) * ease) * (v - this.value);
    return this.value;
  }
}

const FINGERS = [5, 9, 13, 17];
const PALM = [0, 5, 9, 13, 17];
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: P3) => Math.hypot(a[0], a[1], a[2]);
const angle = (a: P3, b: P3) =>
  (Math.acos(clamp((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (len(a) * len(b) || 1), -1, 1)) * 180) / Math.PI;

/**
 * Otwarcie dłoni 0–1 z kątów w stawach czterech palców. Kąty liczone w trzech wymiarach nie zależą od tego,
 * czy dłoń jest nad aparatem pochylona albo obrócona, a długość palca na obrazie zależy.
 */
export function openness(world: readonly P3[]) {
  let sum = 0;
  for (const k of FINGERS) {
    const base = sub(world[k], world[0]);
    const mid = sub(world[k + 1], world[k]);
    const tip = sub(world[k + 3], world[k + 1]);
    sum += 1 - clamp((angle(base, mid) + angle(mid, tip) - 45) / 90);
  }
  return sum / 4;
}
/** Środek śródręcza i jego wielkość, liczone w wysokościach obrazu. */
export function palm(image: readonly P3[], aspect: number) {
  let x = 0;
  let y = 0;
  for (const k of PALM) {
    x += image[k][0] / PALM.length;
    y += image[k][1] / PALM.length;
  }
  const d = (a: number, b: number) => Math.hypot((image[a][0] - image[b][0]) * aspect, image[a][1] - image[b][1]);
  return { x, y, size: Math.max(d(0, 9), d(5, 17) * 1.25) };
}

const OPEN = 0.55;
const SHUT = 0.32;
/** Tyle czasu dłoń może zniknąć z obrazu, zanim dźwięk zgaśnie. */
export const COAST = 0.22;
/** Wyprzedzenie ruchu w sekundach: nadrabia część czasu, który zabiera aparat i model. */
const LEAD = 0.03;
const SURE = 0.6;

export class TrackedHand {
  /** Stały numer dłoni, dopóki jest widoczna: decyduje o ścieżce nagrania i kolorze. */
  readonly slot: number;
  /** Położenie na ekranie: 0–1, y rośnie w górę. */
  x = 0.5;
  y = 0.5;
  open = 0;
  /** Dłoń otwarta, czyli gra. */
  playing = false;
  seen = 0;
  size = 0.3;
  /** Punkty do rysowania: względem środka dłoni, w jej wielkościach, w układzie ekranu (y w dół). */
  points: [number, number][] = [];
  /** Ostatni środek na obrazie, do rozpoznania tej samej dłoni w następnej klatce. */
  at = { x: 0, y: 0 };
  /** Klatki od pojawienia się: pojedynczy błąd modelu nie zdąży zagrać. */
  age = 0;
  private fx = new OneEuro(1.7, 7);
  private fy = new OneEuro(1.5, 6);
  private fo = new OneEuro(3, 1.5);
  private votes = 0;

  constructor(slot: number) {
    this.slot = slot;
  }
  update(raw: RawHand, f: Frame, c: TrackConfig) {
    const p = palm(raw.image, f.aspect);
    const ease = 2.4 ** (1 - 2 * c.smooth);
    const map = (v: number) => clamp((v - 0.5) / c.reach + 0.5);
    // obraz z przedniego aparatu jest odbity: ręka w prawo to na ekranie też w prawo
    this.fx.next(map(1 - p.x), f.t, ease);
    this.fy.next(map(1 - p.y), f.t, ease);
    this.x = clamp(this.fx.value + clamp(this.fx.speed * LEAD, -0.05, 0.05));
    this.y = clamp(this.fy.value + clamp(this.fy.speed * LEAD, -0.05, 0.05));
    this.open = this.fo.next(openness(raw.world), f.t);
    this.size = p.size;
    this.at = p;
    this.seen = f.t;
    this.points = raw.image.map((q) => [((p.x - q[0]) * f.aspect) / p.size, (q[1] - p.y) / p.size]);
    this.age++;
    // otwarcie i zamknięcie mają osobne progi i muszą się powtórzyć w dwóch klatkach
    const want = this.playing ? this.open > SHUT : this.open > OPEN;
    this.votes = want === this.playing ? 0 : this.votes + 1;
    if (this.votes >= 2) {
      this.playing = want;
      this.votes = 0;
    }
  }
}

/** Dłonie z kolejnych klatek: przypisuje je do stałych numerów i odsiewa pomyłki modelu. */
export class HandTracker {
  hands: TrackedHand[] = [];
  config: TrackConfig;
  constructor(config: TrackConfig) {
    this.config = config;
  }
  reset() {
    this.hands = [];
  }
  update(f: Frame): TrackedHand[] {
    const c = this.config;
    const near = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      Math.hypot((a.x - b.x) * f.aspect, a.y - b.y);
    const found = f.hands
      .map((raw) => ({ raw, p: palm(raw.image, f.aspect) }))
      .filter(({ p }) => p.size > 0.07 && p.size < 1.1)
      .sort((a, b) => b.raw.score - a.raw.score);
    // model czasem zgłasza jedną dłoń dwa razy
    const list = found.filter((a, i) => !found.slice(0, i).some((b) => near(a.p, b.p) < 0.5 * b.p.size));

    // najbliższe pary najpierw, żeby dwie dłonie obok siebie nie zamieniły się numerami
    const pairs = this.hands
      .flatMap((h) => list.map((d) => ({ h, d, far: near(h.at, d.p) })))
      .filter(({ h, far }) => far < Math.max(0.35, h.size * 1.4))
      .sort((a, b) => a.far - b.far);
    const usedH = new Set<TrackedHand>();
    const usedD = new Set<(typeof list)[number]>();
    for (const { h, d } of pairs) {
      if (usedH.has(h) || usedD.has(d)) continue;
      usedH.add(h);
      usedD.add(d);
      h.update(d.raw, f, c);
    }
    this.hands = this.hands.filter((h) => f.t - h.seen <= COAST && h.slot < c.hands);
    for (const d of list) {
      if (usedD.has(d) || d.raw.score < SURE) continue;
      const slot = [0, 1].slice(0, c.hands).find((s) => !this.hands.some((h) => h.slot === s));
      if (slot === undefined) break;
      const h = new TrackedHand(slot);
      h.update(d.raw, f, c);
      this.hands.push(h);
    }
    return this.hands.filter((h) => h.age > 1);
  }
}
