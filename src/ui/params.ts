import type {
  BodyId,
  EngineId,
  GrainSource,
  ModSource,
  ModTarget,
  NoiseKind,
  PartialSet,
  Wave,
  Wavetable,
  YTarget,
  Zone
} from '../engine/types.ts';

// Rejestr parametrów. Każdy wpis musi mieć opis w src/help/content.ts: pilnuje tego typ HelpBase oraz test.

const UNITS = {
  pct: { f: (v: number) => Math.round(v * 100) + '%', p: (n: number) => n / 100 },
  sec: { f: (v: number) => (v < 1 ? Math.round(v * 1000) + ' ms' : v.toFixed(1) + ' s'), p: (n: number) => n },
  hz: { f: (v: number) => (v < 1000 ? Math.round(v) + ' Hz' : (v / 1000).toFixed(1) + ' kHz'), p: (n: number) => n },
  rate: { f: (v: number) => v.toFixed(2) + ' Hz', p: (n: number) => n },
  oct: { f: (v: number) => v.toFixed(1) + ' okt.', p: (n: number) => n },
  ct: { f: (v: number) => Math.round(v) + ' c', p: (n: number) => n },
  st: { f: (v: number) => (v > 0 ? '+' : '') + Math.round(v) + ' pt', p: (n: number) => Math.round(n) },
  int: { f: (v: number) => String(Math.round(v)), p: (n: number) => Math.round(n) },
  num: { f: (v: number) => v.toFixed(1), p: (n: number) => n },
  ratio: { f: (v: number) => v.toFixed(2), p: (n: number) => n },
  mul: { f: (v: number) => '×' + v.toFixed(2), p: (n: number) => n },
  pan: {
    f: (v: number) => (Math.abs(v) < 0.02 ? 'środek' : (v < 0 ? 'L ' : 'P ') + Math.round(Math.abs(v) * 100)),
    p: (n: number) => n / 100
  }
};
export interface ParamSpec {
  label: string;
  min: number;
  max: number;
  unit: keyof typeof UNITS;
  /** Skala wykładnicza, dla czasu i częstotliwości. */
  exp?: boolean;
}
const p = (label: string, min: number, max: number, unit: keyof typeof UNITS, exp = false): ParamSpec => ({
  label,
  min,
  max,
  unit,
  exp
});

export const PARAMS = {
  'patch.l1': p('Oscylator 1', 0, 1, 'pct'),
  'patch.l2': p('Oscylator 2', 0, 1, 'pct'),
  'patch.l3': p('Oscylator 3', 0, 1, 'pct'),
  'patch.s2': p('Interwał osc. 2', -24, 24, 'st'),
  'patch.s3': p('Interwał osc. 3', -24, 24, 'st'),
  'patch.d2': p('Detune osc. 2', -40, 40, 'ct'),
  'patch.d3': p('Detune osc. 3', -40, 40, 'ct'),
  'patch.uni': p('Unison', 1, 7, 'int'),
  'patch.spr': p('Rozstrojenie', 0, 50, 'ct'),
  'patch.wid': p('Szerokość stereo', 0, 1, 'pct'),
  'patch.aN': p('Liczba składowych', 1, 12, 'int'),
  'patch.aT': p('Przyciemnienie', -0.5, 2.5, 'num'),
  'patch.aS': p('Rozciągnięcie', 0, 2, 'num'),
  'patch.aD': p('Gaśnięcie góry', 0, 2, 'num'),
  'patch.aB': p('Dudnienie', 0, 12, 'ct'),
  'patch.fmI': p('Głębokość FM 1', 0, 5, 'num'),
  'patch.fmR': p('Proporcja FM 1', 0.25, 14, 'ratio'),
  'patch.fm2I': p('Głębokość FM 2', 0, 5, 'num'),
  'patch.fm2R': p('Proporcja FM 2', 0.25, 14, 'ratio'),
  'patch.c2R': p('Drugi nośnik', 0.25, 8, 'ratio'),
  'patch.fmE': p('Obwiednia FM', 0, 1, 'pct'),
  'patch.rmR': p('Proporcja modulatora', 0.01, 8, 'ratio'),
  'patch.rmD': p('Głębokość mnożenia', 0, 1, 'pct'),
  'patch.pos': p('Pozycja w tablicy', 0, 1, 'pct'),
  'patch.gD': p('Gęstość ziaren', 2, 40, 'int'),
  'patch.gS': p('Długość ziarna', 0.02, 0.6, 'sec', true),
  'patch.gJ': p('Rozrzut pozycji', 0, 1, 'pct'),
  'patch.gO': p('Skoki oktawowe', 0, 1, 'pct'),
  'patch.sB': p('Jasność struny', 0, 1, 'pct'),
  'patch.sD': p('Długość drgań', 0, 1, 'pct'),
  'patch.sP': p('Miejsce szarpnięcia', 0.02, 0.5, 'pct'),
  'patch.pD': p('Spadek wysokości', -3, 5, 'oct'),
  'patch.pT': p('Czas spadku', 0.005, 0.6, 'sec', true),
  'patch.pN': p('Szum uderzenia', 0, 1, 'pct'),
  'patch.pC': p('Barwa szumu', 150, 10000, 'hz', true),
  'patch.pM': p('Metal', 0, 1, 'pct'),
  'patch.smS': p('Początek sampla', 0, 1, 'pct'),
  'patch.smE': p('Koniec sampla', 0, 1, 'pct'),
  'patch.smT': p('Strojenie sampla', -24, 24, 'st'),
  'patch.smC': p('Dostrojenie sampla', -100, 100, 'ct'),
  'patch.noise': p('Domieszka szumu', 0, 1, 'pct'),
  'patch.nQ': p('Skupienie szumu', 0.5, 50, 'num', true),
  'patch.nR': p('Szum surowy', 0, 1, 'pct'),
  'patch.a': p('Atak', 0.002, 3, 'sec', true),
  'patch.d': p('Opadanie', 0.02, 6, 'sec', true),
  'patch.s': p('Podtrzymanie', 0, 1, 'pct'),
  'patch.r': p('Wybrzmiewanie', 0.04, 6, 'sec', true),
  'patch.cut': p('Częstotliwość filtra', 60, 12000, 'hz', true),
  'patch.res': p('Rezonans', 0.1, 18, 'num'),
  'patch.track': p('Śledzenie nut', 0, 1, 'pct'),
  'patch.fenv': p('Obwiednia filtra', 0, 5, 'oct'),
  'patch.fa': p('Atak filtra', 0.002, 2, 'sec', true),
  'patch.fd': p('Opadanie filtra', 0, 4, 'sec'),
  'patch.fs': p('Podtrzymanie filtra', 0, 1, 'pct'),
  'patch.ma': p('Atak modulacji', 0.002, 6, 'sec', true),
  'patch.md': p('Opadanie modulacji', 0.02, 4, 'sec', true),
  'patch.ms': p('Podtrzymanie modulacji', 0, 1, 'pct'),
  'patch.bm': p('Udział rezonansu', 0, 1, 'pct'),
  'patch.vow': p('Samogłoska A–E–I–O–U', 0, 4, 'num'),
  'patch.drv': p('Nasycenie warstwy', 0, 1, 'pct'),
  'patch.vibD': p('Vibrato', 0, 100, 'ct'),
  'patch.vibR': p('Tempo vibrata', 0.5, 12, 'rate'),
  'patch.lfoR': p('Tempo LFO 1', 0.05, 16, 'rate', true),
  'patch.lfoF': p('LFO 1 na filtr', 0, 3, 'oct'),
  'patch.lfoA': p('LFO 1 na głośność', 0, 1, 'pct'),
  'patch.lfoP': p('LFO 1 na wysokość', 0, 200, 'ct'),
  'patch.l2R': p('Tempo LFO 2', 0.02, 10, 'rate', true),
  'patch.shift': p('Oktawa instrumentu', -3, 3, 'int'),
  'layer.gain': p('Głośność warstwy', 0, 2, 'pct'),
  'layer.pan': p('Panorama', -1, 1, 'pan'),
  'layer.trans': p('Transpozycja', -24, 24, 'st'),
  'layer.cut': p('Filtr warstwy', -4, 4, 'oct'),
  'layer.att': p('Narastanie warstwy', 0.1, 10, 'mul', true),
  'layer.rel': p('Wybrzmiewanie warstwy', 0.1, 5, 'mul', true),
  'perf.snap': p('Przyciąganie do skali', 0, 1, 'pct'),
  'perf.dyn': p('Prędkość → dynamika', 0, 1, 'pct'),
  'perf.swirl': p('Kółka → modulacja', 0, 2, 'pct'),
  'perf.glide': p('Portamento', 0.004, 1, 'sec', true),
  'perf.att': p('Dodatkowe narastanie', 0, 2, 'sec'),
  'perf.rel': p('Dodatkowe wybrzmiewanie', 0, 4, 'sec'),
  'perf.beat': p('Bęben w trybie Rhythm', 0, 1, 'pct'),
  'fx.rev': p('Reverb (pogłos)', 0, 1, 'pct'),
  'fx.revT': p('Długość pogłosu', 0.4, 7, 'sec'),
  'fx.delay': p('Delay', 0, 1, 'pct'),
  'fx.delFb': p('Powtórzenia delaya', 0, 0.9, 'pct'),
  'fx.echo': p('Echo', 0, 1, 'pct'),
  'fx.echoT': p('Czas echa', 0.08, 1.2, 'sec'),
  'fx.echoFb': p('Powtórzenia echa', 0, 0.75, 'pct'),
  'fx.chorus': p('Chorus', 0, 1, 'pct'),
  'fx.phas': p('Phaser', 0, 1, 'pct'),
  'fx.drive': p('Przester', 0, 1, 'pct'),
  'fx.crush': p('Redukcja bitów', 0, 1, 'pct'),
  'fx.lp': p('Dolnoprzepustowy', 200, 18000, 'hz', true),
  'fx.hp': p('Górnoprzepustowy', 20, 2500, 'hz', true),
  'vis.size': p('Wielkość smug', 0.3, 3, 'num'),
  'vis.life': p('Czas zanikania', 0.6, 9, 'sec'),
  'vis.flow': p('Siła ruchu', 0, 4, 'num'),
  'vis.curl': p('Wiry', 0, 45, 'int'),
  'vis.spin': p('Obrót przy palcu', 0, 3, 'num'),
  'vis.buoy': p('Unoszenie', -2, 2, 'num'),
  'vis.pull': p('Przyciąganie obrazu', 0, 4, 'num'),
  'vis.wave': p('Fale', 0, 3, 'num'),
  'vis.disp': p('Rozszczepienie barw', 0, 2, 'num'),
  'vis.part': p('Cząsteczki', 0, 1.5, 'num'),
  'vis.bloom': p('Poświata', 0, 1.6, 'num'),
  'vis.stars': p('Gwiazdy', 0, 1, 'pct'),
  'vis.grid': p('Siatka', 0, 1, 'pct'),
  'vis.ink': p('Kontury', 0, 1, 'pct'),
  'vis.metal': p('Metal w obrazie', 0, 1, 'pct'),
  master: p('Głośność', 0, 1, 'pct'),
  bpm: p('Tempo BPM', 40, 200, 'int')
} satisfies Record<string, ParamSpec>;
export type ParamId = keyof typeof PARAMS;

export const format = (id: ParamId, v: number) => UNITS[PARAMS[id].unit].f(v).replace('.', ',');
/** Rozumie „1,5 s”, „300 ms”, „2 kHz”, „-12”, „35%”. Zwraca null, gdy to nie liczba. */
export function parse(id: ParamId, text: string): number | null {
  const s = PARAMS[id] as ParamSpec;
  const t = text.trim().toLowerCase().replace(',', '.').replace('−', '-');
  if (s.unit === 'pan' && /środ|srod/.test(t)) return 0;
  const m = t.match(/-?\d*\.?\d+/);
  if (!m) return null;
  let n = Number(m[0]);
  if (s.unit === 'sec' && /ms/.test(t)) n /= 1000;
  if (s.unit === 'hz' && /k/.test(t)) n *= 1000;
  if (s.unit === 'pan' && /^l/.test(t)) n = -Math.abs(n);
  return Math.min(s.max, Math.max(s.min, UNITS[s.unit].p(n)));
}

const WAVES: [Wave, string][] = [
  ['sine', 'Sinus'],
  ['triangle', 'Trójkąt'],
  ['sawtooth', 'Piła'],
  ['square', 'Prostokąt']
];
const opt = <T extends string | number | boolean>(label: string, options: [T, string][]) => ({ label, options });
export const CHOICES = {
  'patch.eng': opt<EngineId>('Technika syntezy', [
    ['sub', 'Subtraktywna'],
    ['add', 'Addytywna'],
    ['fm', 'FM'],
    ['ring', 'AM / Ring'],
    ['wave', 'Wavetable'],
    ['grain', 'Granularna'],
    ['string', 'Struna'],
    ['perc', 'Perkusyjna'],
    ['noise', 'Szum'],
    ['sample', 'Mój sampel']
  ]),
  'patch.o1': opt('Fala 1', WAVES),
  'patch.o2': opt('Fala 2', WAVES),
  'patch.o3': opt('Fala 3', WAVES),
  'patch.smM': opt<'once' | 'grain'>('Sposób grania sampla', [
    ['once', 'Od początku'],
    ['grain', 'Ziarna']
  ]),
  'patch.smL': opt('Powtarzanie sampla', [
    [false, 'Raz'],
    [true, 'W pętli']
  ]),
  'patch.smV': opt('Kierunek sampla', [
    [false, 'Do przodu'],
    [true, 'Od tyłu']
  ]),
  'patch.smK': opt('Wysokość sampla', [
    [true, 'Za palcem'],
    [false, 'Stała']
  ]),
  'patch.set': opt<PartialSet>('Układ składowych', [
    ['harm', 'Harmoniczne'],
    ['odd', 'Nieparzyste'],
    ['organ', 'Organy'],
    ['reed', 'Stroik'],
    ['piano', 'Struna sztywna'],
    ['bell', 'Dzwon'],
    ['bar', 'Sztabka'],
    ['glass', 'Szkło'],
    ['bowl', 'Misa'],
    ['skin', 'Membrana'],
    ['gong', 'Gong'],
    ['cluster', 'Klaster']
  ]),
  'patch.alg': opt('Algorytm FM', [
    [0, 'M1 + M2 → N'],
    [1, 'M2 → M1 → N'],
    [2, 'Dwie pary']
  ]),
  'patch.rmM': opt('Rodzaj mnożenia', [
    ['ring', 'Ring Modulation'],
    ['am', 'AM']
  ]),
  'patch.wt': opt<Wavetable>('Tablica fal', [
    ['pwm', 'PWM'],
    ['vocal', 'Wokalna'],
    ['digital', 'Cyfrowa'],
    ['metal', 'Metaliczna'],
    ['sweep', 'Rozjaśniana'],
    ['organic', 'Organiczna']
  ]),
  'patch.gs': opt<GrainSource>('Źródło ziaren', [
    ['choir', 'Chór'],
    ['glass', 'Szkło'],
    ['strings', 'Smyczki'],
    ['air', 'Powietrze'],
    ['signal', 'Sygnały']
  ]),
  'patch.nk': opt<NoiseKind>('Rodzaj szumu', [
    ['white', 'Biały'],
    ['pink', 'Różowy'],
    ['brown', 'Brązowy'],
    ['dust', 'Iskry'],
    ['crackle', 'Trzaski'],
    ['static', 'Radiowy']
  ]),
  'patch.ft': opt<BiquadFilterType>('Typ filtra', [
    ['lowpass', 'Dolnoprzep.'],
    ['bandpass', 'Pasmowy'],
    ['highpass', 'Górnoprzep.']
  ]),
  'patch.f24': opt('Nachylenie', [
    [false, '12 dB'],
    [true, '24 dB']
  ]),
  'patch.body': opt<BodyId>('Rezonans korpusu', [
    ['none', 'Brak'],
    ['vowel', 'Głos'],
    ['violin', 'Skrzypce'],
    ['guitar', 'Gitara'],
    ['box', 'Skrzynia'],
    ['tube', 'Rura'],
    ['plate', 'Blacha'],
    ['horn', 'Czara'],
    ['radio', 'Głośniczek']
  ]),
  'patch.lfoT': opt('Kształt LFO 1', WAVES),
  'patch.l2T': opt('Kształt LFO 2', WAVES),
  'layer.zone': opt<Zone>('Strefa', [
    ['all', 'Cały ekran'],
    ['left', 'Lewa połowa'],
    ['right', 'Prawa połowa'],
    ['low', 'Dół'],
    ['high', 'Góra'],
    ['f1', 'Palec 1'],
    ['f2', 'Palec 2'],
    ['f3', 'Palec 3'],
    ['f4', 'Palec 4+']
  ]),
  'perf.y': opt<YTarget>('Oś Y steruje', [
    ['volume', 'Głośnością'],
    ['filter', 'Filtrem'],
    ['timbre', 'Barwą'],
    ['vibrato', 'Vibratem']
  ]),
  'fx.delDiv': opt('Rytm delaya', [
    [0.25, '1/16'],
    [0.5, '1/8'],
    [0.75, '1/8 z kropką'],
    [1, '1/4'],
    [1.5, '1/4 z kropką'],
    [2, '1/2']
  ]),
  'vis.sym': opt('Symetria', [
    [1, 'Brak'],
    [2, '2 osie'],
    [3, '3 osie'],
    [4, '4 osie'],
    [6, '6 osi']
  ])
};
export type ChoiceId = keyof typeof CHOICES;

export const MOD_SOURCES: [ModSource, string][] = [
  ['env', 'Obwiednia'],
  ['lfo', 'LFO 1'],
  ['lfo2', 'LFO 2'],
  ['y', 'Oś Y'],
  ['speed', 'Prędkość'],
  ['swirl', 'Kółka'],
  ['press', 'Nacisk'],
  ['key', 'Wysokość'],
  ['rand', 'Losowo']
];
export const MOD_TARGETS: [ModTarget, string][] = [
  ['pitch', 'Wysokość'],
  ['cut', 'Filtr'],
  ['res', 'Rezonans'],
  ['amp', 'Głośność'],
  ['pan', 'Panorama'],
  ['fm', 'Głębokość FM'],
  ['pos', 'Pozycja']
];

/** Parametry źródła widoczne dla danej techniki. */
export const ENGINE_PARAMS: Record<EngineId, (ParamId | ChoiceId)[]> = {
  sub: [
    'patch.o1',
    'patch.l1',
    'patch.uni',
    'patch.spr',
    'patch.wid',
    'patch.o2',
    'patch.l2',
    'patch.s2',
    'patch.d2',
    'patch.o3',
    'patch.l3',
    'patch.s3',
    'patch.d3',
    'patch.fmI',
    'patch.fmR'
  ],
  add: ['patch.set', 'patch.aN', 'patch.aT', 'patch.aD', 'patch.aB', 'patch.aS'],
  fm: ['patch.alg', 'patch.fmE', 'patch.fmI', 'patch.fmR', 'patch.fm2I', 'patch.fm2R', 'patch.c2R'],
  ring: ['patch.rmM', 'patch.rmD', 'patch.rmR', 'patch.o1', 'patch.l1', 'patch.o2', 'patch.l2', 'patch.s2'],
  wave: ['patch.wt', 'patch.pos', 'patch.uni', 'patch.spr', 'patch.o2', 'patch.l2', 'patch.s2'],
  grain: ['patch.gs', 'patch.pos', 'patch.gD', 'patch.gS', 'patch.gJ', 'patch.gO', 'patch.wid'],
  string: ['patch.sB', 'patch.sD', 'patch.sP'],
  perc: ['patch.o1', 'patch.pD', 'patch.pT', 'patch.pN', 'patch.pC', 'patch.pM', 'patch.o2', 'patch.l2', 'patch.s2'],
  sample: [
    'patch.smM',
    'patch.smK',
    'patch.smL',
    'patch.smV',
    'patch.smS',
    'patch.smE',
    'patch.smT',
    'patch.smC',
    'patch.gS',
    'patch.gD',
    'patch.gJ',
    'patch.gO',
    'patch.wid'
  ],
  noise: ['patch.nk', 'patch.nQ', 'patch.nR']
};
export const GROUPS = {
  env: ['patch.a', 'patch.d', 'patch.s', 'patch.r'],
  filter: [
    'patch.ft',
    'patch.f24',
    'patch.cut',
    'patch.res',
    'patch.track',
    'patch.fenv',
    'patch.fa',
    'patch.fd',
    'patch.fs'
  ],
  body: ['patch.body', 'patch.bm', 'patch.vow', 'patch.drv', 'patch.noise', 'patch.shift'],
  mod: [
    'patch.vibD',
    'patch.vibR',
    'patch.lfoT',
    'patch.lfoR',
    'patch.lfoF',
    'patch.lfoA',
    'patch.lfoP',
    'patch.l2T',
    'patch.l2R'
  ],
  modEnv: ['patch.ma', 'patch.md', 'patch.ms'],
  layer: ['layer.zone', 'layer.gain', 'layer.pan', 'layer.trans', 'layer.cut', 'layer.att', 'layer.rel'],
  gestures: ['perf.y', 'perf.snap', 'perf.dyn', 'perf.swirl', 'perf.glide', 'perf.att', 'perf.rel', 'perf.beat'],
  space: ['fx.rev', 'fx.revT', 'fx.delay', 'fx.delDiv', 'fx.delFb', 'fx.echo', 'fx.echoT', 'fx.echoFb'],
  color: ['fx.chorus', 'fx.phas', 'fx.drive', 'fx.crush', 'fx.lp', 'fx.hp'],
  visual: [
    'vis.size',
    'vis.life',
    'vis.flow',
    'vis.curl',
    'vis.spin',
    'vis.buoy',
    'vis.pull',
    'vis.wave',
    'vis.disp',
    'vis.part',
    'vis.bloom',
    'vis.stars',
    'vis.grid',
    'vis.ink',
    'vis.metal',
    'vis.sym'
  ]
} satisfies Record<string, (ParamId | ChoiceId)[]>;
export const isParam = (id: string): id is ParamId => id in PARAMS;

/** Funkcje bez suwaka: przełączniki, przyciski i części aplikacji. Też wymagają opisu w pomocy. */
export const FEATURES = {
  'perf.gate': 'Pulsy w tempie',
  'perf.strum': 'Uderzanie nut przesunięciem',
  hold: 'Podtrzymaj nuty',
  guides: 'Linie nut',
  touch: 'Palec',
  tools: 'Przyciski na polu gry',
  update: 'Aktualizacja',
  updAuto: 'Sprawdzaj',
  updBeta: 'Wersje próbne',
  metro: 'Metronom',
  film: 'Nagrywaj też film',
  visual: 'Obraz',
  sound: 'Dźwięk',
  'tonal.root': 'Tonacja',
  'tonal.scale': 'Skala',
  'tonal.oct': 'Najniższa oktawa',
  'tonal.octs': 'Zakres',
  quality: 'Jakość grafiki',
  power: 'Moc silnika dźwięku',
  latency: 'Opóźnienie dźwięku',
  density: 'Wielkość przycisków i tekstu',
  favorites: 'Ulubione i ostatnie',
  listen: 'Podgląd dźwięku',
  welcomeSound: 'Dźwięk powitalny',
  report: 'Raport techniczny',
  welcomeAnim: 'Animacja startowa',
  mic: 'Nagrywanie mikrofonem',
  wizard: 'Kreator brzmienia',
  sample: 'Własny sampel',
  tutor: 'Samouczek',
  'macro.cut': 'Cutoff (filtr)',
  'macro.res': 'Rezonans',
  'macro.att': 'Attack (narastanie)',
  'macro.rel': 'Release (wybrzmiewanie)',
  layers: 'Warstwy instrumentów',
  matrix: 'Macierz modulacji',
  masters: 'Zestawy',
  instruments: 'Instrumenty',
  modes: 'Tryby gry',
  racks: 'Zestawy efektów',
  themes: 'Motywy obrazu',
  generator: 'Generator kombinacji',
  amount: 'Intensywność losowania',
  locks: 'Blokady losowania',
  history: 'Cofanie zmian',
  looper: 'Looper',
  auto: 'Auto',
  relax: 'Tryb relaksacyjny',
  record: 'Nagrywanie',
  overdub: 'Dogrywanie',
  sessionLoop: 'Pętla sesji',
  trackSound: 'Brzmienie ścieżki',
  trackMix: 'Wyciszenie, solo i poziom ścieżki',
  sessionFx: 'Efekty i obraz sesji',
  timeline: 'Oś czasu',
  export: 'Eksport',
  import: 'Wczytywanie sesji',
  makeFilm: 'Tworzenie filmu',
  hide: 'Ukrywanie',
  motion: 'Kontrolery ruchu',
  'motion.mode': 'Tryby gry kontrolerami',
  'motion.feel': 'Charakter ruchu',
  'motion.curve': 'Dokładność przy środku',
  'motion.accel': 'Zasięg szybkiego ruchu',
  'motion.limit': 'Ograniczenie skoków',
  'motion.predict': 'Wyprzedzanie ruchu',
  'motion.quant': 'Trafianie w nuty',
  'motion.key': 'Tonacja i zakres ręki',
  'motion.glide': 'Przejście między nutami',
  'motion.chord': 'Akordy z kontrolera',
  'motion.lab': 'Własne gesty',
  'motion.when': 'Kiedy działa gest',
  'motion.match': 'Tolerancja gestu',
  zones: 'Strefy na ekranie',
  'zones.kind': 'Zadanie strefy',
  'zones.show': 'Granice stref',
  'zones.who': 'Kogo dotyczą strefy',
  'loop.bars': 'Długość pętli',
  'loop.q': 'Wyrównanie nut',
  'loop.count': 'Odliczanie',
  'loop.save': 'Zapis pętli',
  'motion.sim': 'Symulator kontrolerów',
  'motion.sound': 'Brzmienie kontrolera',
  'motion.act': 'Aktywacja dźwięku',
  'motion.vol': 'Głośność kontrolera',
  'motion.pan': 'Panorama kontrolera',
  'motion.color': 'Kolor kontrolera',
  'motion.kit': 'Bębny w powietrzu',
  'motion.hit': 'Próg uderzenia',
  'motion.gap': 'Odstęp uderzeń',
  'motion.profile': 'Profile kontrolerów',
  'motion.center': 'Kalibracja kontrolera',
  'motion.sens': 'Czułość ruchu',
  'motion.smooth': 'Wygładzanie ruchu',
  'motion.dead': 'Martwa strefa',
  'motion.range': 'Kąt do brzegu',
  'motion.reach': 'Zasięg ekranu',
  'motion.axes': 'Kierunki osi',
  'motion.always': 'Zawsze włączone',
  'motion.lock': 'Blokady ruchów',
  'motion.reset': 'Ustawienia domyślne',
  'motion.map': 'Przypisania ruchu',
  'motion.button': 'Przycisk kontrolera',
  'motion.gesture': 'Gesty kontrolera',
  'motion.rate': 'Częstotliwość czujnika',
  'motion.log': 'Dane czujnika'
} as const;
export type FeatureId = keyof typeof FEATURES;

/** Krótsze nazwy na suwakach, żeby mieściły się w dwóch kolumnach. Pełna nazwa jest w pomocy i w oknie wartości. */
const SHORT: Partial<Record<ParamId | ChoiceId, string>> = {
  'fx.rev': 'Reverb',
  'patch.smS': 'Początek',
  'patch.smE': 'Koniec',
  'patch.smT': 'Strojenie',
  'patch.smC': 'Dostrojenie',
  'patch.smM': 'Granie',
  'patch.smL': 'Powtarzanie',
  'patch.smV': 'Kierunek',
  'patch.smK': 'Wysokość',
  'patch.l1': 'Osc. 1',
  'patch.l2': 'Osc. 2',
  'patch.l3': 'Osc. 3',
  'patch.s2': 'Interwał 2',
  'patch.s3': 'Interwał 3',
  'patch.d2': 'Detune 2',
  'patch.d3': 'Detune 3',
  'patch.wid': 'Stereo',
  'patch.aN': 'Składowe',
  'patch.rmR': 'Proporcja',
  'patch.rmD': 'Głębokość',
  'patch.rmM': 'Mnożenie',
  'patch.pos': 'Pozycja',
  'patch.gJ': 'Rozrzut',
  'patch.sB': 'Jasność',
  'patch.sD': 'Długość',
  'patch.sP': 'Szarpnięcie',
  'patch.pD': 'Spadek wys.',
  'patch.pN': 'Szum',
  'patch.pC': 'Barwa szumu',
  'patch.noise': 'Szum',
  'patch.nQ': 'Skupienie',
  'patch.cut': 'Cutoff',
  'patch.track': 'Key track',
  'patch.fenv': 'Obwiednia',
  'patch.fa': 'Attack',
  'patch.fd': 'Decay',
  'patch.fs': 'Sustain',
  'patch.ma': 'Attack',
  'patch.md': 'Decay',
  'patch.ms': 'Sustain',
  'patch.a': 'Attack',
  'patch.d': 'Decay',
  'patch.s': 'Sustain',
  'patch.r': 'Release',
  'patch.eng': 'Synteza',
  'patch.body': 'Korpus',
  'patch.bm': 'Udział',
  'patch.vow': 'Samogłoska',
  'patch.drv': 'Nasycenie',
  'patch.shift': 'Oktawa',
  'patch.vibR': 'Vibrato Hz',
  'patch.lfoR': 'LFO 1',
  'patch.l2R': 'LFO 2',
  'patch.lfoF': 'LFO 1 filtr',
  'patch.lfoA': 'LFO 1 głośn.',
  'patch.lfoP': 'LFO 1 wys.',
  'layer.gain': 'Głośność',
  'layer.trans': 'Transpoz.',
  'layer.cut': 'Filtr',
  'layer.att': 'Attack',
  'layer.rel': 'Release',
  'perf.snap': 'Magnes skali',
  'perf.dyn': 'Dynamika',
  'perf.swirl': 'Kółka',
  'perf.att': 'Attack +',
  'perf.rel': 'Release +',
  'perf.beat': 'Bęben',
  'fx.revT': 'Dł. pogłosu',
  'fx.delFb': 'Powt. delaya',
  'fx.echoFb': 'Powt. echa',
  'fx.crush': 'Bitcrusher',
  'fx.lp': 'Low-pass',
  'fx.hp': 'High-pass',
  'vis.size': 'Smugi',
  'vis.life': 'Zanikanie',
  'vis.spin': 'Obrót',
  'vis.pull': 'Przyciąg.',
  'vis.disp': 'Pryzmat',
  'vis.metal': 'Metal'
};
export const shortLabel = (id: ParamId | ChoiceId): string =>
  SHORT[id] ?? (isParam(id) ? PARAMS[id].label : CHOICES[id].label);
