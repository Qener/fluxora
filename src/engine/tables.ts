import type { BodyId, GrainSource, NoiseKind, PartialSet, Wavetable } from './types.ts';

// Materiał do syntezy: składowe, tablice fal, bufory szumu, ziaren i strun. Wszystko liczone w aplikacji, bez próbek.

/** Składowe: proporcja częstotliwości i poziom. Proporcje nieharmoniczne naśladują drgania płyt, prętów i membran. */
export const PARTIALS: Record<PartialSet, [ratio: number, level: number][]> = {
  harm: Array.from({ length: 12 }, (_, i) => [i + 1, 1]),
  odd: Array.from({ length: 10 }, (_, i) => [2 * i + 1, 1]),
  organ: [
    [0.5, 0.7],
    [1, 1],
    [1.5, 0.45],
    [2, 0.8],
    [3, 0.5],
    [4, 0.55],
    [5, 0.2],
    [6, 0.25],
    [8, 0.4]
  ],
  reed: [
    [1, 1],
    [2, 0.75],
    [3, 0.9],
    [4, 0.5],
    [5, 0.65],
    [6, 0.3],
    [7, 0.4],
    [9, 0.25],
    [11, 0.15]
  ],
  bell: [
    [0.5, 0.55],
    [1, 0.8],
    [1.2, 0.7],
    [1.5, 0.35],
    [2, 1],
    [2.67, 0.35],
    [3, 0.4],
    [4.2, 0.3],
    [5.4, 0.2],
    [6.8, 0.12]
  ],
  bar: [
    [1, 1],
    [3.93, 0.4],
    [9.54, 0.16],
    [16.7, 0.05]
  ],
  glass: [
    [1, 1],
    [2.32, 0.5],
    [4.25, 0.38],
    [6.63, 0.25],
    [9.38, 0.12]
  ],
  bowl: [
    [1, 1],
    [2.71, 0.65],
    [5.15, 0.4],
    [8.1, 0.2],
    [11.6, 0.08]
  ],
  skin: [
    [1, 1],
    [1.59, 0.65],
    [2.14, 0.45],
    [2.3, 0.35],
    [2.65, 0.28],
    [2.92, 0.22]
  ],
  gong: [
    [1, 0.8],
    [1.48, 0.7],
    [1.73, 0.55],
    [2.1, 0.8],
    [2.66, 0.6],
    [3.1, 0.5],
    [3.73, 0.45],
    [4.31, 0.4],
    [5.2, 0.3],
    [6.4, 0.22]
  ],
  piano: [
    [1, 1],
    [2.002, 0.62],
    [3.007, 0.42],
    [4.016, 0.3],
    [5.031, 0.2],
    [6.054, 0.15],
    [7.085, 0.08],
    [8.127, 0.07],
    [9.18, 0.05],
    [10.25, 0.03]
  ],
  cluster: [
    [1, 1],
    [1.06, 0.9],
    [1.19, 0.8],
    [1.41, 0.85],
    [1.5, 0.6],
    [1.78, 0.6],
    [2.12, 0.5],
    [2.52, 0.4]
  ]
};

/** Rezonanse korpusu: [częstotliwość, dobroć, poziom]. To uproszczone modele, nie pomiary prawdziwych instrumentów. */
export const BODIES: Record<Exclude<BodyId, 'none' | 'vowel'>, [number, number, number][]> = {
  violin: [
    [285, 5, 1],
    [460, 5, 0.9],
    [1050, 3, 0.7],
    [2700, 3, 0.85]
  ],
  guitar: [
    [104, 5, 1],
    [208, 5, 1],
    [430, 4, 0.6],
    [2300, 2, 0.35]
  ],
  box: [
    [130, 3, 0.8],
    [360, 2.5, 0.8],
    [920, 2, 0.6],
    [2500, 2, 0.5]
  ],
  tube: [
    [390, 10, 1.2],
    [1170, 10, 1],
    [1950, 10, 0.8],
    [2730, 10, 0.6]
  ],
  plate: [
    [523, 24, 1.6],
    [1187, 26, 1.6],
    [2093, 28, 1.4],
    [3729, 30, 1.2]
  ],
  radio: [
    [900, 1.4, 1],
    [1500, 1.6, 1],
    [2200, 2, 0.8],
    [2900, 3, 0.4]
  ],
  horn: [
    [480, 1.6, 1],
    [1250, 2, 0.9],
    [2300, 2.5, 0.5],
    [3300, 3, 0.2]
  ]
};
/** Formanty samogłosek A, E, I, O, U. */
export const VOWELS: [number, number, number][] = [
  [800, 1150, 2900],
  [420, 1700, 2600],
  [290, 2200, 3000],
  [450, 820, 2830],
  [325, 700, 2530]
];

// --- tablice fal: cztery klatki harmonicznych, między którymi płynnie przechodzi pozycja ---
type Spectrum = (n: number) => number;
const FRAMES: Record<Wavetable, [Spectrum, Spectrum, Spectrum, Spectrum]> = {
  pwm: [
    (n) => (n % 2 ? 1 / n : 0),
    (n) => Math.sin(Math.PI * n * 0.35) / n,
    (n) => Math.sin(Math.PI * n * 0.2) / n,
    (n) => (Math.sin(Math.PI * n * 0.08) / n) * 2
  ],
  vocal: [
    (n) => peaks(n, [4, 6, 14], 1.3),
    (n) => peaks(n, [2, 9, 13], 1.2),
    (n) => peaks(n, [2, 12, 16], 1.1),
    (n) => peaks(n, [2, 4, 14], 1.2)
  ],
  digital: [
    (n) => ([1, 2, 4, 8].includes(n) ? 1 / Math.sqrt(n) : 0),
    (n) => ([1, 3, 7, 12, 19].includes(n) ? 0.7 : 0),
    (n) => ([1, 5, 6, 11, 17, 23].includes(n) ? 0.6 : 0),
    (n) => ([2, 9, 13, 21, 27, 31].includes(n) ? 0.5 : n === 1 ? 0.4 : 0)
  ],
  metal: [
    (n) => (n === 1 ? 1 : n === 7 ? 0.3 : 0),
    (n) => (n === 1 ? 0.8 : [5, 8, 13].includes(n) ? 0.5 : 0),
    (n) => ([3, 10, 14, 22].includes(n) ? 0.55 : n === 1 ? 0.5 : 0),
    (n) => ([6, 15, 19, 26, 33].includes(n) ? 0.5 : n === 1 ? 0.3 : 0)
  ],
  sweep: [
    (n) => (n === 1 ? 1 : 0),
    (n) => (n <= 4 ? 1 / n : 0),
    (n) => (n <= 14 ? 1 / n : 0),
    (n) => (n <= 48 ? 1 / n ** 0.75 : 0)
  ],
  organic: [
    (n) => Math.exp(-n * 0.9) * 2.4,
    (n) => (n % 2 ? Math.exp(-n * 0.35) * 1.6 : 0.08 / n),
    (n) => Math.exp(-(((n - 3) / 1.6) ** 2)) + (n === 1 ? 0.5 : 0),
    (n) => Math.exp(-(((n - 7) / 3) ** 2)) * 0.8 + (n === 1 ? 0.6 : 0)
  ]
};
function peaks(n: number, at: number[], w: number) {
  return at.reduce((s, c, i) => s + Math.exp(-(((n - c) / w) ** 2)) / (1 + i * 0.6), 0) + 0.25 / n ** 1.5;
}
export function wavetable(ac: BaseAudioContext, id: Wavetable): PeriodicWave[] {
  return FRAMES[id].map((f) => {
    const N = 64;
    const re = new Float32Array(N);
    const im = new Float32Array(N);
    let e = 0;
    for (let n = 1; n < N; n++) {
      im[n] = f(n);
      e += im[n] ** 2;
    }
    const k = 0.75 / Math.sqrt(e);
    for (let n = 1; n < N; n++) im[n] *= k;
    return ac.createPeriodicWave(re, im, { disableNormalization: true });
  });
}
/** Krzywe przenikania klatek dla WaveShaper: wejście -1..1 to pozycja 0..1. */
export const FRAME_CURVES = [0, 1, 2, 3].map((k) => {
  const c = new Float32Array(257);
  for (let i = 0; i < 257; i++) c[i] = Math.cos(Math.min(1, Math.abs((i / 256) * 3 - k)) * (Math.PI / 2));
  return c;
});

// --- szumy ---
export function noiseBuffer(ac: BaseAudioContext, kind: NoiseKind): AudioBuffer {
  const sr = ac.sampleRate;
  const N = Math.floor(sr * 2.5);
  const b = ac.createBuffer(1, N, sr);
  const d = b.getChannelData(0);
  const r = () => Math.random() * 2 - 1;
  let p0 = 0;
  let p1 = 0;
  let p2 = 0;
  let hold = 0;
  for (let i = 0; i < N; i++) {
    const w = r();
    if (kind === 'white') d[i] = w;
    else if (kind === 'pink') {
      p0 = 0.99765 * p0 + w * 0.099;
      p1 = 0.963 * p1 + w * 0.2965;
      p2 = 0.57 * p2 + w * 1.0527;
      d[i] = (p0 + p1 + p2 + w * 0.1848) * 0.22;
    } else if (kind === 'brown') {
      p0 = (p0 + 0.02 * w) / 1.02;
      d[i] = p0 * 3.4;
    } else if (kind === 'dust') {
      if (Math.random() < 0.0018) p0 = r() * 2;
      p0 *= 0.965;
      d[i] = p0 * w;
    } else if (kind === 'crackle') {
      if (Math.random() < 0.00035) p0 = 1.6 * Math.sign(w);
      p0 *= -0.86;
      p1 = 0.995 * p1 + w * 0.02;
      d[i] = p0 + p1 * 0.5;
    } else {
      // static: schodkowy szum z wahaniem poziomu, jak radio między stacjami
      if (i % 5 === 0) hold = w;
      if (i % 2200 === 0) p1 = 0.25 + Math.random() * 0.75;
      p0 += (p1 - p0) * 0.002;
      d[i] = hold * p0;
    }
  }
  return b;
}

// --- źródła ziaren, strojone do 220 Hz ---
export const GRAIN_HZ = 220;
export function grainBuffer(ac: BaseAudioContext, kind: GrainSource): AudioBuffer {
  const sr = 24000;
  const N = sr * 3;
  const b = ac.createBuffer(1, N, sr);
  const d = b.getChannelData(0);
  const tone = (hz: number, lvl: number, wob: number, am: (t: number) => number) => {
    const wr = 0.2 + Math.random() * 5;
    const ph = Math.random() * 6.28;
    let p = Math.random() * 6.28;
    for (let i = 0; i < N; i++) {
      const t = i / sr;
      p += (2 * Math.PI * hz * (1 + wob * Math.sin(wr * t * 6.28 + ph))) / sr;
      d[i] += Math.sin(p) * lvl * am(t);
    }
  };
  const flat = () => 1;
  if (kind === 'choir')
    for (let n = 1; n <= 14; n++) {
      const hz = GRAIN_HZ * n;
      const f = [800, 1150, 2900].reduce((s, c, i) => s + Math.exp(-(((hz - c) / 190) ** 2)) / (1 + i), 0.12 / n);
      const at = Math.random() * 6;
      tone(hz, f * 0.4, 0.004, (t) => 0.7 + 0.3 * Math.sin(t * 2.1 + at));
    }
  else if (kind === 'glass')
    for (const r of [1, 2.32, 4.25, 6.63, 9.38, 13]) {
      const at = Math.random() * 3;
      tone(GRAIN_HZ * r, 0.35 / Math.sqrt(r), 0.0005, (t) => Math.abs(Math.sin(t * (0.7 + r * 0.13) + at)) ** 3);
    }
  else if (kind === 'strings')
    for (let v = 0; v < 3; v++)
      for (let n = 1; n <= 9; n++) tone(GRAIN_HZ * n * (1 + (v - 1) * 0.005), 0.2 / n, 0.003, flat);
  else if (kind === 'air') {
    let a = 0;
    let c = 0;
    const w = (2 * Math.PI * GRAIN_HZ) / sr;
    for (let i = 0; i < N; i++) {
      // wąski rezonator na szumie: oddech z wyczuwalną wysokością
      const x = Math.random() * 2 - 1;
      const y = 2 * 0.996 * Math.cos(w) * a - 0.996 ** 2 * c + x * 0.02;
      c = a;
      a = y;
      d[i] = y * 0.6 + x * 0.12;
    }
  } else {
    // signal: krótkie tony o losowej wysokości, jak odbiornik krótkofalowy
    let hz = GRAIN_HZ;
    let p = 0;
    for (let i = 0; i < N; i++) {
      if (i % Math.floor(sr * 0.06) === 0) hz = GRAIN_HZ * [1, 1, 1.5, 2, 3, 4, 0.5][Math.floor(Math.random() * 7)];
      p += (2 * Math.PI * hz) / sr;
      d[i] = Math.sign(Math.sin(p + 2.4 * Math.sin(p * 1.41))) * 0.35;
    }
  }
  let pk = 0;
  for (const v of d) pk = Math.max(pk, Math.abs(v));
  for (let i = 0; i < N; i++) d[i] *= 0.85 / pk;
  return b;
}

/** Struna metodą Karplusa-Stronga: pętla opóźniająca z filtrem strat, policzona do bufora. */
export function stringBuffer(ac: BaseAudioContext, hz: number, bright: number, sustain: number, pickAt: number) {
  const sr = ac.sampleRate;
  const N = Math.max(8, Math.round(sr / hz - 0.5));
  const len = Math.floor(sr * (0.5 + 3.4 * sustain));
  const b = ac.createBuffer(1, len, sr);
  const d = b.getChannelData(0);
  const ex = new Float32Array(N);
  let lp = 0;
  const k = 0.12 + 0.88 * bright;
  for (let i = 0; i < N; i++) ex[i] = lp += k * (Math.random() * 2 - 1 - lp);
  const off = Math.max(1, Math.round(N * pickAt));
  const ring = new Float32Array(N);
  let mean = 0;
  for (let i = 0; i < N; i++) mean += ring[i] = ex[i] - ex[(i + off) % N]; // miejsce szarpnięcia wycina część alikwotów
  mean /= N;
  for (let i = 0; i < N; i++) ring[i] -= mean;
  const t60 = 0.15 + 5 * sustain ** 1.6;
  const g = 0.001 ** (1 / (hz * t60));
  const s = 0.5 * (1 - bright * 0.75);
  let i0 = 0;
  let prev = ring[N - 1];
  let pk = 0;
  for (let i = 0; i < len; i++) {
    const x = ring[i0];
    d[i] = x;
    pk = Math.max(pk, Math.abs(x));
    ring[i0] = g * ((1 - s) * x + s * prev);
    prev = x;
    i0 = (i0 + 1) % N;
  }
  for (let i = 0; i < len; i++) d[i] = (d[i] / pk) * 0.9 * Math.min(1, (len - i) / (sr * 0.05));
  return { b, cents: 1200 * Math.log2(hz / (sr / (N + s))) };
}
