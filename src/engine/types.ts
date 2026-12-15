// Wspólne typy Sonic Flow. Opisują dane płynące między modułami.

export type Wave = 'sine' | 'triangle' | 'sawtooth' | 'square';
export type YTarget = 'volume' | 'filter' | 'timbre' | 'vibrato';
export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export type QualitySetting = Quality | 'auto';
export type Rgb = number[];

/** Brzmienie głosu: oscylatory, filtr, ADSR, modulacje i reakcja na gest. */
export interface Patch {
  o1: Wave;
  o2: Wave;
  o3: Wave;
  l1: number;
  l2: number;
  l3: number;
  /** Przestrojenie oscylatorów 2 i 3 w półtonach oraz centach. */
  s2: number;
  s3: number;
  d2: number;
  d3: number;
  noise: number;
  fmR: number;
  fmI: number;
  a: number;
  d: number;
  s: number;
  r: number;
  cut: number;
  res: number;
  track: number;
  fenv: number;
  glide: number;
  vibR: number;
  vibD: number;
  lfoT: Wave;
  lfoR: number;
  lfoF: number;
  lfoA: number;
  lfoP: number;
  /** Przyciąganie do skali: 0 = theremin, 1 = zawsze czysta nuta. */
  snap: number;
  y: YTarget;
  dyn: number;
  swirl: number;
  shift: number;
  gate: boolean;
  beat: number;
  gain: number;
}
/** Parametry wspólnego toru efektów. */
export interface Fx {
  hp: number;
  lp: number;
  drive: number;
  chorus: number;
  delay: number;
  delDiv: number;
  delFb: number;
  echo: number;
  echoT: number;
  echoFb: number;
  rev: number;
  revT: number;
}
/** Charakter obrazu. */
export interface Vis {
  pal: string[];
  bg: string;
  life: number;
  flow: number;
  curl: number;
  spin: number;
  pull: number;
  buoy: number;
  size: number;
  sym: number;
  metal: number;
  ink: number;
  stars: number;
  grid: number;
  disp: number;
  bloom: number;
  wave: number;
  part: number;
}
export interface Tonal {
  root: number;
  scale: string;
  oct: number;
  octs: number;
}
/** Niezmienny zestaw przypinany do nuty w chwili dotknięcia. */
export interface Program {
  name: string;
  patch: Patch;
  tonal: Tonal;
  pal: string[];
}
/** Pełne brzmienie z obrazem, złożone z trybu i presetu. */
export interface SoundSet {
  mode: string;
  presetId: string | null;
  scale?: string;
  patch: Patch;
  fx: Fx;
  vis: Vis;
}
export interface Preset {
  id: string;
  name: string;
  mode: string;
  scale?: string;
  patch?: Partial<Patch>;
  fx?: Partial<Fx>;
  vis?: Partial<Vis>;
  /** Presety użytkownika przechowują komplet parametrów. */
  full?: { patch: Patch; fx: Fx; vis: Vis };
  kept?: boolean;
}
export interface Mode {
  name: string;
  desc: string;
  patch: Partial<Patch>;
  fx: Partial<Fx>;
  vis: Partial<Vis>;
}
export interface AppState extends SoundSet {
  tonal: Tonal;
  bpm: number;
  master: number;
  metro: boolean;
  sound: boolean;
  visual: boolean;
  hold: boolean;
  guides: boolean;
  quality: QualitySetting;
  latency: 'interactive' | 'balanced';
  film: boolean;
  dirty: boolean;
}
export type Snapshot = Pick<AppState, 'mode' | 'presetId' | 'patch' | 'fx' | 'vis' | 'tonal' | 'bpm'>;
/** Efekty i obraz odtwarzanej sesji. */
export interface Scene {
  fx: Fx;
  vis: Vis;
  bpm: number;
}

export interface GesturePoint {
  x: number;
  /** 1 = góra ekranu. */
  y: number;
  speed: number;
  swirl: number;
  press: number;
}
export interface Gesture extends GesturePoint {
  type: 'down' | 'move' | 'up';
  id: string;
}
export type Source = 'live' | 'loop' | 'auto' | 'play';
export interface GestureEvent extends Gesture {
  src: Source;
  /** Ścieżka lub warstwa, z której pochodzi gest. */
  lane?: string;
  prog?: Program;
  /** Planowany czas na zegarze audio. */
  t?: number;
}
/** Wynik mapowania gestu: parametry głosu i obrazu. */
export interface Mapped {
  midi: number;
  cents: number;
  gain: number;
  cut: number;
  fm: number;
  morph: number;
  noise: number;
  vib: number;
  pan: number;
  tone: number;
  bright: number;
  amp: number;
  yRaw: number;
  sw: number;
  sp: number;
}
export interface Levels {
  rms: number;
  low: number;
  mid: number;
  high: number;
}

/** Trwały magazyn małych danych (ustawienia, presety). */
export interface KeyValueStorage {
  get<T>(key: string, fallback: T): T;
  set(key: string, value: unknown): boolean;
}

// --- sesje ---
export type EventKind = 'd' | 'm' | 'u';
/** [czas, rodzaj, nuta, x, y, prędkość, skręt, nacisk, indeks brzmienia] */
export type NoteEvent = [number, EventKind, number, number, number, number, number, number, number];
export interface Clip {
  id: string;
  start: number;
  offset: number;
  dur: number;
  ev: NoteEvent[];
}
export interface Instrument {
  name: string;
  patch: Patch;
  pal: string[];
}
export interface Track {
  id: string;
  name: string;
  kind: 'gesture';
  instrument: Instrument | null;
  gain: number;
  mute: boolean;
  solo: boolean;
  clips: Clip[];
}
export type Automation =
  | { t: number; k: 'scene'; v: Scene & Partial<Snapshot> }
  | { t: number; k: 'param'; p: string; v: unknown };
export type MediaKind = 'wav' | 'small' | 'video';
export interface Session {
  v: 2;
  id: string;
  name: string;
  created: number;
  dur: number;
  bpm: number;
  beat0: number;
  meter: number;
  progs: Program[];
  automation: Automation[];
  master: { name: string; fx: Fx; vis: Vis } | null;
  tracks: Track[];
  edited: boolean;
  media?: Partial<Record<MediaKind, string>>;
}
export interface ExportFile {
  filename: string;
  data: Blob;
}
