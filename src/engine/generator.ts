import type { Library } from './library/index.ts';
import { measure, PHRASES, renderPhrase } from './preview.ts';
import type { Fx, Layer, Patch, SoundSet, Vis } from './types.ts';
import { clamp, clone, lerp, pick, rnd } from './util.ts';

// Generator kombinacji: losuje w granicach stylu, szanuje blokady, a na końcu mierzy głośność wyniku.

export type StyleId = 'harmonic' | 'ambient' | 'aggressive' | 'experimental' | 'rhythmic' | 'film' | 'relax' | 'random';
interface Style {
  name: string;
  d: string;
  u: string;
  cats: Record<string, number>;
  modes: string[];
  racks: string[];
  themes: string[];
  scales: string[];
  bpm: [number, number];
  layers: [number, number];
  /** Najwyższa dopuszczalna suma głębokości FM: powyżej ton zamienia się w hałas. */
  fm: number;
}
export const STYLES: Record<StyleId, Style> = {
  harmonic: {
    name: 'Harmoniczny',
    d: 'Barwy o czytelnej wysokości i skale, w których trudno o dysonans.',
    u: 'Melodie i akordy.',
    cats: { Keys: 3, Pluck: 3, Strings: 2, Analog: 2, Choir: 1, Bells: 1, Pads: 1 },
    modes: ['harmonic', 'harmonic', 'strum'],
    racks: ['hall', 'm-harmonic', 'dream', 'room', 'phaser'],
    themes: ['m-harmonic', 'dream', 'aurora', 'm-theremin'],
    scales: ['major', 'minor', 'majorPent', 'minorPent', 'dorian'],
    bpm: [80, 120],
    layers: [1, 2],
    fm: 2
  },
  ambient: {
    name: 'Ambientowy',
    d: 'Długie narastanie, duży pogłos i powolne modulacje.',
    u: 'Tła i ambient.',
    cats: { Ambient: 4, Pads: 4, Choir: 2, Meditation: 1, Organic: 1 },
    modes: ['ambient', 'ambient', 'cosmic'],
    racks: ['m-ambient', 'aurora', 'ocean', 'nebula', 'shimmer'],
    themes: ['m-ambient', 'aurora', 'ocean', 'nebula', 'dream'],
    scales: ['lydian', 'minorPent', 'majorPent', 'dorian'],
    bpm: [60, 90],
    layers: [2, 3],
    fm: 1.6
  },
  aggressive: {
    name: 'Agresywny',
    d: 'Przester, mocne filtry i szybki atak.',
    u: 'Riffy, drop, ciężka elektronika.',
    cats: { Bass: 4, 'Synth Lead': 4, Analog: 2, Experimental: 2 },
    modes: ['bass', 'harmonic', 'psychedelic', 'rhythm'],
    racks: ['acid', 'fire', 'stack', 'm-bass', 'plasma'],
    themes: ['fire', 'plasma', 'm-bass', 'acid'],
    scales: ['phrygian', 'minor', 'harmMinor', 'blues'],
    bpm: [110, 160],
    layers: [1, 2],
    fm: 3.2
  },
  experimental: {
    name: 'Eksperymentalny',
    d: 'Nietypowe techniki, gesty mocno zmieniające barwę.',
    u: 'Szukanie nowych dźwięków.',
    cats: { Experimental: 5, FX: 3, Retro: 1, Organic: 1, Cinematic: 1 },
    modes: ['experimental', 'cosmic', 'psychedelic'],
    racks: ['m-experimental', 'dub', 'bit', 'm-cosmic', 'm-psychedelic'],
    themes: ['m-experimental', 'm-psychedelic', 'metal', 'acid'],
    scales: ['wholeTone', 'locrian', 'hirajoshi', 'chromatic'],
    bpm: [70, 150],
    layers: [1, 3],
    fm: 4.5
  },
  rhythmic: {
    name: 'Rytmiczny',
    d: 'Krótkie dźwięki w tempie z opóźnieniem na raster.',
    u: 'Arpeggia i podkłady.',
    cats: { Pluck: 4, Percussion: 3, Bass: 2, Retro: 1, Bells: 1 },
    modes: ['rhythm', 'rhythm', 'strum'],
    racks: ['m-rhythm', 'pingpong', 'cyber', 'room', 'acid'],
    themes: ['m-rhythm', 'cyber', 'acid', 'plasma'],
    scales: ['minorPent', 'minor', 'dorian', 'phrygian'],
    bpm: [96, 140],
    layers: [1, 3],
    fm: 2.4
  },
  film: {
    name: 'Filmowy',
    d: 'Niski fundament, szeroki środek i akcent w górze.',
    u: 'Sceny, zwiastuny, napięcie.',
    cats: { Cinematic: 4, Strings: 4, Choir: 2, Bells: 1, Pads: 1 },
    modes: ['harmonic', 'ambient'],
    racks: ['hall', 'cathedral', 'dark', 'm-ambient'],
    themes: ['dark', 'nebula', 'm-bass', 'm-cosmic'],
    scales: ['minor', 'harmMinor', 'dorian'],
    bpm: [60, 100],
    layers: [2, 4],
    fm: 1.8
  },
  relax: {
    name: 'Relaksacyjny',
    d: 'Ciche, łagodne barwy bez ostrych ataków i przesteru.',
    u: 'Odpoczynek, oddech, medytacja.',
    cats: { Meditation: 4, Organic: 2, Ambient: 2, Pads: 2, Bells: 1 },
    modes: ['ambient', 'harmonic'],
    racks: ['zen', 'hall', 'dream', 'cathedral'],
    themes: ['zen', 'm-ambient', 'ocean', 'dream'],
    scales: ['hirajoshi', 'majorPent', 'lydian'],
    bpm: [54, 72],
    layers: [1, 2],
    fm: 0.9
  },
  random: {
    name: 'Całkowicie losowy',
    d: 'Dowolne połączenie całej biblioteki.',
    u: 'Gdy chcesz się zaskoczyć.',
    cats: {},
    modes: [],
    racks: [],
    themes: [],
    scales: [],
    bpm: [56, 160],
    layers: [1, 4],
    fm: 3.5
  }
};
/** Grupy, które można zablokować przed losowaniem. */
export const LOCKS = {
  source: ['Instrumenty', 'Zostają te same instrumenty i liczba warstw.'],
  filter: ['Filtr', 'Częstotliwość, rezonans i obwiednia filtra.'],
  env: ['Obwiednie', 'Atak, opadanie, podtrzymanie i wybrzmiewanie.'],
  mod: ['Modulacja', 'Vibrato, LFO i macierz modulacji.'],
  mix: ['Miks warstw', 'Głośność, panorama, transpozycja i strefy.'],
  mode: ['Tryb gry', 'Reakcja na gesty.'],
  fx: ['Efekty', 'Cały zestaw efektów.'],
  vis: ['Obraz', 'Motyw wizualizacji.'],
  scale: ['Skala i tonacja', 'Skala, tonacja i oktawy.'],
  bpm: ['Tempo', 'BPM.']
} as const;
export type LockId = keyof typeof LOCKS;

type Range = [keyof Patch, number, number, boolean, LockId];
const NUDGE: Range[] = [
  ['cut', 150, 9000, true, 'filter'],
  ['res', 0.5, 10, false, 'filter'],
  ['fenv', 0, 4, false, 'filter'],
  ['a', 0.002, 1.8, true, 'env'],
  ['d', 0.08, 4, true, 'env'],
  ['r', 0.08, 4, true, 'env'],
  ['vibD', 0, 22, false, 'mod'],
  ['lfoR', 0.05, 8, true, 'mod'],
  ['lfoF', 0, 1.6, false, 'mod'],
  ['l2R', 0.04, 4, true, 'mod'],
  ['spr', 2, 34, false, 'source'],
  ['d2', -14, 14, false, 'source'],
  ['fmI', 0, 3, false, 'source'],
  ['fmE', 0, 1, false, 'source'],
  ['aT', -0.3, 1.8, false, 'source'],
  ['aD', 0, 1.6, false, 'source'],
  ['pos', 0, 1, false, 'source'],
  ['gS', 0.03, 0.4, true, 'source'],
  ['gO', 0, 0.8, false, 'source'],
  ['sB', 0.2, 1, false, 'source'],
  ['sP', 0.04, 0.5, false, 'source'],
  ['pT', 0.01, 0.3, true, 'source'],
  ['vow', 0, 4, false, 'source'],
  ['drv', 0, 0.7, false, 'source']
];

export interface GeneratorOptions {
  style: StyleId;
  /** 0 = drobne odchylenia bieżącego brzmienia, 1 = wszystko od nowa. */
  amount: number;
  locks: ReadonlySet<string>;
}
export function generate(
  now: SoundSet,
  o: GeneratorOptions,
  lib: Library,
  instruments: { id: string; cat: string }[]
): SoundSet {
  const st = STYLES[o.style];
  const k = clamp(o.amount);
  const lock = (id: LockId) => o.locks.has(id);
  const out = clone(now);
  if (k === 0) return out;
  const choose = () => {
    const cats = Object.entries(st.cats);
    if (!cats.length) return pick(instruments).id;
    let r = Math.random() * cats.reduce((s, [, w]) => s + w, 0);
    const cat = cats.find(([, w]) => (r -= w) <= 0)?.[0] ?? cats[0][0];
    return pick(instruments.filter((i) => i.cat === cat)).id;
  };
  const swap = k < 0.3 ? 0 : (k - 0.15) / 0.85; // poniżej 30% zostają te same instrumenty

  if (!lock('source')) {
    if (Math.random() < swap) {
      const n = Math.round(rnd(st.layers[0], st.layers[1]));
      while (out.layers.length > n) out.layers.pop();
      while (out.layers.length < n) out.layers.push(lib.layer(choose(), place(out.layers.length)));
    }
    out.layers = out.layers.map((l, i) =>
      Math.random() < swap ? lib.layer(choose(), lock('mix') ? mixOf(l) : place(i)) : l
    );
  }
  for (const l of out.layers) nudge(l.patch, k, o.locks);
  if (!lock('mix'))
    for (const l of out.layers) {
      l.pan = clamp(l.pan + rnd(-0.3, 0.3) * k, -0.7, 0.7);
      l.cut = clamp(l.cut + rnd(-1, 1) * k, -2, 2);
    }
  const some = <T>(own: T[], all: T[]) => pick(own.length ? own : all);
  if (!lock('mode') && Math.random() < Math.max(swap, 0.1)) {
    out.mode = some(st.modes, [
      'theremin',
      'harmonic',
      'ambient',
      'cosmic',
      'bass',
      'psychedelic',
      'rhythm',
      'strum',
      'experimental'
    ]);
    out.perf = lib.perf(out.mode);
  }
  if (!lock('fx')) {
    const id = some(st.racks, lib.rackIds);
    const target = lib.fx(id);
    for (const key of Object.keys(target) as (keyof Fx)[])
      out.fx[key] = key === 'delDiv' ? (k > 0.4 ? target[key] : out.fx[key]) : lerp(out.fx[key], target[key], k);
    out.rack = k > 0.85 ? id : null;
  }
  if (!lock('vis') && Math.random() < swap + 0.1) {
    out.theme = some(st.themes, lib.themeIds);
    out.vis = lib.vis(out.theme);
  } else if (!lock('vis')) {
    const v = out.vis as Vis;
    v.curl = clamp(v.curl + rnd(-14, 14) * k, 0, 42);
    v.size = clamp(v.size * 2 ** (rnd(-0.8, 0.8) * k), 0.4, 2.6);
    v.wave = clamp(v.wave + rnd(-0.8, 0.8) * k, 0, 2.6);
  }
  if (!lock('scale') && Math.random() < swap) {
    if (st.scales.length) out.tonal.scale = pick(st.scales);
    out.tonal.root = Math.floor(rnd(12));
  }
  if (!lock('bpm')) out.bpm = Math.round(lerp(out.bpm, rnd(st.bpm[0], st.bpm[1]), k));
  restore(out, now, o.locks);
  return tame(out, st.fm, o.locks);
}
const mixOf = (l: Layer): Partial<Layer> => ({
  gain: l.gain,
  pan: l.pan,
  trans: l.trans,
  cut: l.cut,
  zone: l.zone,
  mute: l.mute
});
/** Druga i kolejne warstwy są cichsze i odsunięte, żeby nie zagłuszały pierwszej. */
function place(i: number): Partial<Layer> {
  if (i === 0) return { gain: 1 };
  return { gain: rnd(0.35, 0.7), pan: pick([-0.35, 0.35, 0, 0.2]), trans: pick([0, 0, 12, -12, 7]) };
}
function nudge(p: Patch, k: number, locks: ReadonlySet<string>) {
  for (const [key, lo, hi, exp, group] of NUDGE) {
    if (locks.has(group) || locks.has('patch.' + key)) continue;
    const v = p[key] as number;
    // parametr wyłączony w instrumencie zostaje wyłączony: konstrukcja brzmienia się nie rozmywa
    if (v === 0 && Math.random() > k * 0.25) continue;
    const u = exp ? Math.log(Math.max(v, lo) / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo);
    const w = clamp(u + (Math.random() + Math.random() - 1) * 0.55 * k);
    Object.assign(p, { [key]: exp ? lo * (hi / lo) ** w : lo + w * (hi - lo) });
  }
}
/** Parametry zablokowane kłódką wracają do wartości sprzed losowania. */
function restore(out: SoundSet, now: SoundSet, locks: ReadonlySet<string>) {
  for (const path of locks) {
    const [a, b] = path.split('.');
    if (!b) {
      if (a === 'bpm') out.bpm = now.bpm;
      continue;
    }
    if (a === 'patch' || a === 'layer')
      out.layers.forEach((l, i) => {
        const src = now.layers[Math.min(i, now.layers.length - 1)];
        if (a === 'patch') Object.assign(l.patch, { [b]: (src.patch as unknown as Record<string, unknown>)[b] });
        else Object.assign(l, { [b]: (src as unknown as Record<string, unknown>)[b] });
      });
    else if (a === 'fx' || a === 'vis' || a === 'perf' || a === 'tonal')
      Object.assign(out[a], { [b]: (now[a] as unknown as Record<string, unknown>)[b] });
  }
}
/** Bezpieczne granice: sprzężenia zawsze wygasają, a rezonans i przester się nie sumują. */
export function tame(s: SoundSet, fm = 4.5, locks: ReadonlySet<string> = new Set()): SoundSet {
  const cap = <T extends object>(o: T, path: string, key: keyof T, hi: number) => {
    if (!locks.has(path) && (o[key] as number) > hi) Object.assign(o, { [key]: hi });
  };
  cap(s.fx, 'fx.delFb', 'delFb', 0.6);
  cap(s.fx, 'fx.echoFb', 'echoFb', 0.6);
  cap(s.fx, 'fx.rev', 'rev', 0.7);
  for (const l of s.layers) {
    const p = l.patch;
    cap(p, 'patch.drv', 'drv', Math.max(0, 1 - s.fx.drive * 0.8));
    cap(p, 'patch.res', 'res', p.drv + s.fx.drive > 0.7 ? 8 : 13);
    cap(p, 'patch.lfoP', 'lfoP', 30);
    const sum = p.fmI + p.fm2I;
    if (p.eng === 'fm' && sum > fm && !locks.has('patch.fmI')) {
      p.fmI *= fm / sum;
      p.fm2I *= fm / sum;
    }
  }
  return s;
}
/** Renderuje krótki akord i ustawia wspólny poziom warstw. Działa poza głównym silnikiem. */
export async function autoLevel(s: SoundSet): Promise<SoundSet> {
  const b = await renderPhrase({ ...s, bpm: Math.max(s.bpm, 100) }, PHRASES.chord, 0.1, 37000);
  const { rms, peak } = measure(b);
  if (!(rms > 0)) return s;
  const g = clamp(Math.min(0.17 / rms, 0.8 / peak), 0.25, 4);
  for (const l of s.layers) l.gain = clamp(l.gain * g, 0.02, 2);
  return s;
}
const A = [
  'Cichy',
  'Złamany',
  'Daleki',
  'Szklany',
  'Nocny',
  'Płynny',
  'Stalowy',
  'Zgubiony',
  'Jasny',
  'Głęboki',
  'Nerwowy',
  'Senny'
];
const B = [
  'horyzont',
  'sygnał',
  'ogród',
  'reaktor',
  'ocean',
  'tunel',
  'pył',
  'żuraw',
  'most',
  'kryształ',
  'wir',
  'szept'
];
export const randomName = () => `${pick(A)} ${pick(B)}`;
