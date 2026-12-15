import type { Fx, Layer, Patch, Perf, Program, Vis } from './types.ts';

// Wartości bazowe i zgodność wstecz. Nowe pole dodane tutaj automatycznie uzupełnia stare presety i nagrania.

export const BASE_PATCH: Patch = {
  eng: 'sub',
  o1: 'sine',
  o2: 'triangle',
  o3: 'sawtooth',
  l1: 1,
  l2: 0,
  l3: 0,
  s2: 0,
  s3: 0,
  d2: 7,
  d3: -7,
  uni: 1,
  spr: 18,
  wid: 0.6,
  set: 'harm',
  aN: 8,
  aT: 1,
  aS: 0,
  aD: 0,
  aB: 0,
  alg: 0,
  fmR: 2,
  fmI: 0,
  fm2R: 1,
  fm2I: 0,
  c2R: 1,
  fmE: 0,
  rmM: 'ring',
  rmR: 1.5,
  rmD: 1,
  wt: 'pwm',
  pos: 0.3,
  gs: 'choir',
  gD: 14,
  gS: 0.16,
  gJ: 0.4,
  gO: 0,
  sB: 0.6,
  sD: 0.7,
  sP: 0.2,
  pD: 2,
  pT: 0.06,
  pN: 0.3,
  pC: 1800,
  pM: 0,
  smp: '',
  smM: 'once',
  smS: 0,
  smE: 1,
  smR: 60,
  smT: 0,
  smC: 0,
  smL: false,
  smV: false,
  smK: true,
  noise: 0,
  nk: 'white',
  nQ: 5,
  nR: 0,
  a: 0.02,
  d: 0.3,
  s: 0.8,
  r: 0.5,
  fenv: 0,
  fa: 0.004,
  fd: 0,
  fs: 0,
  ma: 0.005,
  md: 0.4,
  ms: 0,
  ft: 'lowpass',
  f24: false,
  cut: 3000,
  res: 1,
  track: 0.4,
  body: 'none',
  bm: 0.6,
  vow: 0,
  drv: 0,
  vibR: 5.2,
  vibD: 0,
  lfoT: 'sine',
  lfoR: 0.4,
  lfoF: 0,
  lfoA: 0,
  lfoP: 0,
  l2T: 'sine',
  l2R: 0.15,
  mx: [],
  shift: 0,
  gain: 1
};
export const BASE_PERF: Perf = {
  snap: 1,
  y: 'filter',
  dyn: 0.5,
  swirl: 0.4,
  glide: 0.04,
  gate: false,
  beat: 0,
  strum: false,
  att: 0,
  rel: 0
};
export const BASE_FX: Fx = {
  hp: 25,
  lp: 18000,
  drive: 0,
  chorus: 0,
  delay: 0,
  delDiv: 0.75,
  delFb: 0.4,
  echo: 0,
  echoT: 0.42,
  echoFb: 0.45,
  rev: 0.25,
  revT: 2.5,
  phas: 0,
  crush: 0
};
export const BASE_VIS: Vis = {
  pal: ['#2b59ff', '#19d3ff', '#7affc4', '#ff4fd8'],
  bg: '#03050c',
  life: 3.2,
  flow: 1.6,
  curl: 14,
  spin: 0.5,
  pull: 0,
  buoy: 0,
  size: 1,
  sym: 1,
  metal: 0,
  ink: 0,
  stars: 0,
  grid: 0,
  disp: 0.4,
  bloom: 0.8,
  wave: 0.6,
  part: 0.6
};
export const BASE_LAYER: Omit<Layer, 'patch'> = {
  inst: null,
  name: 'Warstwa',
  gain: 1,
  pan: 0,
  trans: 0,
  cut: 0,
  att: 1,
  rel: 1,
  mute: false,
  zone: 'all'
};
export const makeLayer = (patch: Partial<Patch>, o: Partial<Layer> = {}): Layer => ({
  ...BASE_LAYER,
  ...o,
  patch: { ...BASE_PATCH, ...patch }
});

const layerCache = new WeakMap<object, Layer[]>();
/** Warstwy programu. Nagrania sprzed wersji 0.4 zamieniają się w jedną warstwę o identycznym brzmieniu. */
export function layersOf(pr: Program): Layer[] {
  if (pr.layers) return pr.layers;
  let l = layerCache.get(pr.patch);
  if (!l) layerCache.set(pr.patch, (l = [makeLayer(pr.patch, { name: pr.name })]));
  return l;
}
const perfCache = new WeakMap<object, Perf>();
/** Sposób gry. W starych nagraniach był częścią brzmienia. */
export function perfOf(pr: Program): Perf {
  if (pr.perf) return pr.perf;
  let p = perfCache.get(pr.patch);
  if (!p) perfCache.set(pr.patch, (p = pickPerf(pr.patch as Patch & Partial<Perf>)));
  return p;
}
export function pickPerf(o: Partial<Perf>): Perf {
  const p = { ...BASE_PERF };
  for (const k of Object.keys(BASE_PERF) as (keyof Perf)[]) if (o[k] !== undefined) Object.assign(p, { [k]: o[k] });
  return p;
}
export function zoneHit(l: Layer, x: number, y: number, finger: number) {
  switch (l.zone) {
    case 'left':
      return x < 0.5;
    case 'right':
      return x >= 0.5;
    case 'low':
      return y < 0.5;
    case 'high':
      return y >= 0.5;
    case 'f1':
      return finger === 0;
    case 'f2':
      return finger === 1;
    case 'f3':
      return finger === 2;
    case 'f4':
      return finger >= 3;
    default:
      return true;
  }
}
