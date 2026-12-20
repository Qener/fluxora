// Wspólne typy FLUXORA. Opisują dane płynące między modułami.

export type Wave = 'sine' | 'triangle' | 'sawtooth' | 'square';
export type YTarget = 'volume' | 'filter' | 'timbre' | 'vibrato';
/** Technika syntezy źródła dźwięku. */
export type EngineId = 'sub' | 'add' | 'fm' | 'ring' | 'wave' | 'grain' | 'string' | 'perc' | 'noise' | 'sample';
export type PartialSet =
  | 'harm'
  | 'odd'
  | 'organ'
  | 'reed'
  | 'bell'
  | 'bar'
  | 'glass'
  | 'bowl'
  | 'skin'
  | 'gong'
  | 'piano'
  | 'cluster';
export type Wavetable = 'pwm' | 'vocal' | 'digital' | 'metal' | 'sweep' | 'organic';
export type GrainSource = 'choir' | 'glass' | 'strings' | 'air' | 'signal';
export type NoiseKind = 'white' | 'pink' | 'brown' | 'dust' | 'crackle' | 'static';
export type BodyId = 'none' | 'vowel' | 'violin' | 'guitar' | 'box' | 'tube' | 'plate' | 'radio' | 'horn';
export type ModSource = 'env' | 'lfo' | 'lfo2' | 'y' | 'speed' | 'swirl' | 'press' | 'key' | 'rand';
export type ModTarget = 'pitch' | 'cut' | 'res' | 'amp' | 'pan' | 'fm' | 'pos';
/** Połączenie w macierzy modulacji: skąd, dokąd, ile (-1..1). */
export type ModSlot = [ModSource, ModTarget, number];
export type Zone = 'all' | 'left' | 'right' | 'low' | 'high' | 'f1' | 'f2' | 'f3' | 'f4';
export type Power = 'auto' | 'eco' | 'normal' | 'max';
export type Density = 'compact' | 'standard' | 'large';
export type Quality = 'nano' | 'mini' | 'low' | 'medium' | 'high' | 'ultra';
export type QualitySetting = Quality | 'auto';
export type Rgb = number[];

/** Sposób gry: jak gest zamienia się w dźwięk. Niezależny od instrumentu. */
export interface Perf {
  /** Przyciąganie do skali: 0 = theremin, 1 = zawsze czysta nuta. */
  snap: number;
  y: YTarget;
  dyn: number;
  swirl: number;
  glide: number;
  gate: boolean;
  beat: number;
  /** Przesunięcie palca na kolejną nutę uderza ją od nowa. */
  strum: boolean;
  /** Dodatkowe narastanie i wybrzmiewanie w sekundach. */
  att: number;
  rel: number;
}
/** Instrument: źródło dźwięku, filtr, obwiednie, rezonans i modulacje jednego głosu. */
export interface Patch {
  eng: EngineId;
  // oscylatory (subtraktywna, pierścieniowa)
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
  uni: number;
  spr: number;
  wid: number;
  // addytywna
  set: PartialSet;
  aN: number;
  aT: number;
  aS: number;
  aD: number;
  aB: number;
  // FM
  alg: number;
  fmR: number;
  fmI: number;
  fm2R: number;
  fm2I: number;
  c2R: number;
  /** Ile głębokości FM zanika z obwiednią modulacji. */
  fmE: number;
  // AM i modulacja pierścieniowa
  rmM: 'am' | 'ring';
  rmR: number;
  rmD: number;
  // tablice fal
  wt: Wavetable;
  pos: number;
  // granularna
  gs: GrainSource;
  gD: number;
  gS: number;
  gJ: number;
  gO: number;
  // struna
  sB: number;
  sD: number;
  sP: number;
  // perkusyjna
  pD: number;
  pT: number;
  pN: number;
  pC: number;
  pM: number;
  // sampel użytkownika
  smp: string;
  /** Odtwarzanie od początku wycinka albo ziarna z miejsca wskazanego palcem. */
  smM: 'once' | 'grain';
  /** Początek i koniec wycinka (0–1). */
  smS: number;
  smE: number;
  /** Nuta, na której nagrano sampel (MIDI), oraz poprawka w półtonach i centach. */
  smR: number;
  smT: number;
  smC: number;
  smL: boolean;
  smV: boolean;
  /** Czy wysokość idzie za palcem. */
  smK: boolean;
  // szum
  noise: number;
  nk: NoiseKind;
  nQ: number;
  nR: number;
  // obwiednie: amplituda, filtr, modulacja
  a: number;
  d: number;
  s: number;
  r: number;
  fenv: number;
  fa: number;
  fd: number;
  fs: number;
  ma: number;
  md: number;
  ms: number;
  // filtr głosu
  ft: BiquadFilterType;
  f24: boolean;
  cut: number;
  res: number;
  track: number;
  // rezonans korpusu i przesterowanie warstwy
  body: BodyId;
  bm: number;
  vow: number;
  drv: number;
  // modulatory
  vibR: number;
  vibD: number;
  lfoT: Wave;
  lfoR: number;
  lfoF: number;
  lfoA: number;
  lfoP: number;
  l2T: Wave;
  l2R: number;
  mx: ModSlot[];
  shift: number;
  gain: number;
}
/** Warstwa: instrument z własnym miejscem w miksie i na ekranie. */
export interface Layer {
  inst: string | null;
  name: string;
  patch: Patch;
  gain: number;
  pan: number;
  trans: number;
  /** Przesunięcie filtra w oktawach. */
  cut: number;
  /** Mnożniki narastania i wybrzmiewania. */
  att: number;
  rel: number;
  mute: boolean;
  zone: Zone;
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
  phas: number;
  crush: number;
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
  /** Pierwsza słyszalna warstwa. Nagrania sprzed wersji 0.4 mają tylko ją, razem z polami gry. */
  patch: Patch;
  layers?: Layer[];
  perf?: Perf;
  tonal: Tonal;
  pal: string[];
}
/** Pozycja biblioteki. Opis jest obowiązkowy: trafia do pomocy. */
export interface LibraryItem {
  id: string;
  name: string;
  /** Charakter brzmienia lub działania. */
  d: string;
  /** Proponowane zastosowanie. */
  u: string;
}
export interface InstrumentDef extends LibraryItem {
  cat: string;
  p: Partial<Patch>;
}
export interface PerfDef extends LibraryItem {
  perf: Partial<Perf>;
}
export interface RackDef extends LibraryItem {
  fx: Partial<Fx>;
}
export interface ThemeDef extends LibraryItem {
  vis: Partial<Vis>;
}
/** Zestaw (Master Preset): komplet instrumentów, trybu gry, efektów i obrazu. */
export interface MasterDef extends LibraryItem {
  inst: (string | [string, Partial<Layer>])[];
  mode: string;
  perf?: Partial<Perf>;
  fx: string;
  vis: string;
  scale?: string;
  bpm?: number;
}
/** Komplet ustawień brzmienia i obrazu: jednostka zapisu, losowania i cofania. */
export interface SoundSet {
  layers: Layer[];
  perf: Perf;
  fx: Fx;
  vis: Vis;
  mode: string;
  rack: string | null;
  theme: string | null;
  presetId: string | null;
  tonal: Tonal;
  bpm: number;
}
export interface UserPreset {
  id: string;
  name: string;
  set: SoundSet;
  kept?: boolean;
}
/** Preset użytkownika z wersji do 0.3. */
export interface LegacyPreset {
  id: string;
  name: string;
  mode: string;
  scale?: string;
  full: { patch: Partial<Patch> & Partial<Perf>; fx: Partial<Fx>; vis: Vis };
}
export type TouchMode = 'glide' | 'notes' | 'latch';
export interface AppState extends SoundSet {
  /** Warstwa wybrana do edycji i jej skróty. */
  sel: number;
  readonly layer: Layer;
  readonly patch: Patch;
  master: number;
  metro: boolean;
  sound: boolean;
  visual: boolean;
  hold: boolean;
  /** Palec: płynnie, każda nuta osobno albo nuta do ponownego dotknięcia. */
  touch: TouchMode;
  /** Małe przyciski na polu gry: oktawy, zakres, palec, strefy. */
  tools: boolean;
  guides: boolean;
  quality: QualitySetting;
  power: Power;
  density: Density;
  /** Wersja układu interfejsu. */
  uiv: number;
  /** Podgląd dźwięku po każdej zmianie. */
  preview: boolean;
  welcomeSound: boolean;
  welcomeAnim: boolean;
  /** Obraz wybrany ręcznie: zestawy i losowanie go nie zmieniają. */
  pinVis: boolean;
  /** Samouczek był już pokazany. */
  taught: boolean;
  panel: number;
  latency: 'auto' | 'interactive' | 'balanced';
  film: boolean;
  dirty: boolean;
}
export type Snapshot = SoundSet;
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
  /** Który z kolei palec na ekranie, od 0. */
  finger?: number;
}
/** Zmiany pojedynczej nuty z kontrolera ruchu, dodawane do wyniku mapowania. Brak pola = bez zmiany. */
export interface Mod {
  /** Półtony. */
  pitch?: number;
  /** Mnożnik głośności. */
  gain?: number;
  pan?: number;
  /** Oktawy filtra. */
  cut?: number;
  res?: number;
  /** Głębokość vibrato w centach. */
  vib?: number;
  fm?: number;
  morph?: number;
  /** Przesunięcie koloru w palecie. */
  tint?: number;
}
/** Zapis zmian w nagraniu i pętli: pitch, gain, pan, cut, res, vib, fm, morph, tint. */
export type ModPack = (number | null)[];
export type Source = 'live' | 'loop' | 'auto' | 'play';
export interface GestureEvent extends Gesture {
  src: Source;
  /** Ścieżka lub warstwa, z której pochodzi gest. */
  lane?: string;
  prog?: Program;
  /** Planowany czas na zegarze audio. */
  t?: number;
  mod?: Mod;
  /** Kontroler ruchu, z którego pochodzi gest, i jego nazwa na ścieżce nagrania. */
  ctl?: string;
  label?: string;
  /** Poziom ścieżki, z której pochodzi gest (warstwa loopera). */
  vol?: number;
  /** Nuta gra bieżącym brzmieniem, więc idzie za zmianami suwaków. */
  follow?: boolean;
}
/** Wynik mapowania gestu: wspólny dla wszystkich warstw nuty. */
export interface Mapped {
  x: number;
  press: number;
  midi: number;
  cents: number;
  gain: number;
  cut: number;
  morph: number;
  vib: number;
  pan: number;
  tone: number;
  bright: number;
  amp: number;
  yRaw: number;
  sw: number;
  sp: number;
  /** Dodatkowy rezonans i FM z kontrolera ruchu. */
  res?: number;
  fm?: number;
  tint?: number;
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
/** [czas, rodzaj, nuta, x, y, prędkość, skręt, nacisk, indeks brzmienia, palec, zmiany z kontrolera] */
export type NoteEvent = [number, EventKind, number, number, number, number, number, number, number, number?, ModPack?];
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
  layers?: Layer[];
  perf?: Perf;
  pal?: string[];
}
export interface Track {
  id: string;
  name: string;
  kind: 'gesture';
  instrument: Instrument | null;
  gain: number;
  mute: boolean;
  solo: boolean;
  /** Przesunięcie w panoramie, od -1 do 1. Brak = środek. */
  pan?: number;
  clips: Clip[];
  /** Kontroler ruchu, którym nagrano ścieżkę: „L” albo „R”. */
  ctl?: string;
}
export type Automation =
  | { t: number; k: 'scene'; v: Scene & Partial<Snapshot> }
  | { t: number; k: 'param'; p: string; v: unknown };
export type MediaKind = 'wav' | 'small' | 'video';
/** Pętla w ćwierćnutach. `prog` wskazuje brzmienie w `Session.progs`. */
export interface LoopData {
  len: number;
  layers: {
    name: string;
    color: string;
    gain: number;
    pan: number;
    mute: boolean;
    solo: boolean;
    strokes: { s: number; ev: (number | ModPack | undefined)[][]; prog: number; part?: string }[];
  }[];
}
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
  /** Efekty lub obraz podmienione dla całej sesji. */
  master: { name?: string; fx?: Fx; vis?: Vis; fxName?: string; visName?: string } | null;
  tracks: Track[];
  /** Sesja powstała z pętli i można ją znów otworzyć w looperze. */
  loop?: LoopData;
  edited: boolean;
  media?: Partial<Record<MediaKind, string>>;
}
export interface ExportFile {
  filename: string;
  data: Blob;
}
