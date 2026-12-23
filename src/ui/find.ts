import { INSTRUMENTS, MASTERS, MODES, RACKS, THEMES } from '../engine/library/index.ts';
import { fold } from './fold.ts';
import { MODULES, tabDef, type TabId, TABS } from './nav.ts';
import {
  type ChoiceId,
  CHOICES,
  ENGINE_PARAMS,
  FEATURES,
  type FeatureId,
  GROUPS,
  type ParamId,
  PARAMS
} from './params.ts';

// Wyszukiwarka w menu: strony, każda funkcja, każdy parametr i wszystkie brzmienia w jednym indeksie.

/** Na której stronie leży funkcja. Test pilnuje, żeby żadnej nie brakowało. */
export const PLACES: Partial<Record<TabId, readonly FeatureId[]>> = {
  library: ['masters', 'instruments'],
  favs: ['favorites'],
  random: ['generator', 'amount', 'locks'],
  easy: ['wizard', 'sample', 'mic', 'macro.cut', 'macro.res', 'macro.att', 'macro.rel'],
  layers: ['layers'],
  mod: ['matrix'],
  fx: ['racks'],
  play: ['modes', 'perf.gate', 'perf.strum', 'tonal.root', 'tonal.scale', 'tonal.oct', 'tonal.octs'],
  pads: ['motion', 'motion.sim', 'motion.profile'],
  mode: [
    'motion.mode',
    'motion.sound',
    'motion.act',
    'motion.vol',
    'motion.pan',
    'motion.color',
    'motion.kit',
    'motion.hit',
    'motion.gap',
    'motion.quant',
    'motion.key',
    'motion.glide',
    'motion.chord',
    'motion.always'
  ],
  feel: [
    'motion.feel',
    'motion.center',
    'motion.sens',
    'motion.range',
    'motion.curve',
    'motion.accel',
    'motion.smooth',
    'motion.dead',
    'motion.limit',
    'motion.predict',
    'motion.reach',
    'motion.axes',
    'motion.lock',
    'motion.reset'
  ],
  map: ['motion.map', 'motion.button', 'motion.gesture'],
  gestures: ['motion.lab', 'motion.when', 'motion.match'],
  zones: ['zones', 'zones.kind', 'zones.show', 'zones.who'],
  diag: ['motion.rate', 'motion.log'],
  hand: ['hand', 'hand.style', 'hand.count', 'hand.reach', 'hand.smooth'],
  look: ['themes'],
  vis: ['quality'],
  studio: ['record', 'film', 'import', 'export', 'overdub', 'sessionLoop', 'trackSound', 'trackMix', 'sessionFx'],
  looper: ['looper', 'loop.bars', 'loop.q', 'loop.count', 'loop.save', 'auto'],
  setup: ['touch', 'hold', 'guides', 'tools', 'metro'],
  av: ['sound', 'visual', 'listen', 'power', 'latency', 'welcomeSound', 'welcomeAnim'],
  about: ['update', 'updAuto', 'updBeta', 'density', 'report', 'tutor']
};
/** Nie mają własnego miejsca na stronie: są w nagłówku, w menu albo dopiero w otwartym nagraniu. */
export const ELSEWHERE: readonly FeatureId[] = ['history', 'relax', 'hide', 'timeline', 'makeFilm'];

export type Found =
  | { kind: 'tab'; id: TabId }
  | { kind: 'feature'; id: FeatureId; tab: TabId }
  | { kind: 'param'; id: ParamId | ChoiceId }
  | { kind: 'sound'; id: string }
  | { kind: 'rack' | 'theme' | 'mode'; id: string };
export interface Hit {
  what: Found;
  name: string;
  where: string;
}
/** Słowa, którymi ludzie szukają rzeczy nazwanych tu inaczej. */
const ALSO: Record<string, string> = {
  'fx.rev': 'pogłos echo hala',
  'fx.delay': 'echo opóźnienie',
  'patch.cut': 'filtr jasność',
  'patch.res': 'rezonans filtr',
  master: 'głośność poziom',
  bpm: 'tempo szybkość',
  density: 'rozmiar czcionka małe duże',
  update: 'nowa wersja apk pobierz',
  touch: 'sposób gry palcem nuty',
  metro: 'klik rytm',
  hand: 'aparat kamera theremin',
  motion: 'triki bluetooth kontroler',
  'tonal.oct': 'wyżej niżej',
  quality: 'płynność grafika zacina',
  power: 'trzeszczy trzaski',
  latency: 'opóźnienie lag'
};
const PARAM_TAB: [TabId, readonly string[]][] = [
  ['source', [...Object.values(ENGINE_PARAMS).flat(), ...GROUPS.body, 'patch.eng']],
  ['shape', [...GROUPS.env, ...GROUPS.filter]],
  ['mod', [...GROUPS.mod, ...GROUPS.modEnv]],
  ['layers', GROUPS.layer],
  ['play', GROUPS.gestures],
  ['fx', [...GROUPS.space, ...GROUPS.color, 'master']],
  ['vis', GROUPS.visual],
  ['looper', ['bpm']]
];
const place = (t: TabId) => `${MODULES[tabDef(t).module].name} → ${tabDef(t).name}`;
const PARAM_HOME = new Map<string, TabId>();
for (const [t, ids] of PARAM_TAB) for (const id of ids) if (!PARAM_HOME.has(id)) PARAM_HOME.set(id, t);

const ALL: { hit: Hit; name: string; more: string }[] = [];
const add = (what: Found, name: string, where: string, more = '') =>
  ALL.push({ hit: { what, name, where }, name: fold(name), more: fold(`${where} ${more} ${ALSO[what.id] ?? ''}`) });
for (const id of Object.keys(TABS) as TabId[])
  add({ kind: 'tab', id }, tabDef(id).name, MODULES[tabDef(id).module].name);
for (const [tab, ids] of Object.entries(PLACES) as [TabId, readonly FeatureId[]][])
  for (const id of ids) add({ kind: 'feature', id, tab }, FEATURES[id], place(tab));
for (const [id, t] of PARAM_HOME) {
  const spec = PARAMS[id as ParamId] ?? CHOICES[id as ChoiceId];
  if (spec) add({ kind: 'param', id: id as ParamId | ChoiceId }, spec.label, place(t));
}
for (const m of MASTERS) add({ kind: 'sound', id: 's:' + m.id }, m.name, 'Zestaw', m.d);
for (const i of INSTRUMENTS) add({ kind: 'sound', id: 'i:' + i.id }, i.name, 'Instrument', i.d);
for (const x of RACKS) add({ kind: 'rack', id: x.id }, x.name, 'Zestaw efektów');
for (const x of THEMES) add({ kind: 'theme', id: x.id }, x.name, 'Motyw obrazu');
for (const x of MODES) add({ kind: 'mode', id: x.id }, x.name, 'Tryb gry');

/** Trafienia od najlepszych: początek nazwy, środek nazwy, opis. `skip` odrzuca to, co teraz nie działa. */
export function find(query: string, skip: (f: Found) => boolean = () => false, limit = 40): Hit[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const rank = (x: (typeof ALL)[number]) => {
    let n = 0;
    for (const w of words) {
      const at = x.name.indexOf(w);
      if (at === 0) n += 4;
      else if (at > 0) n += x.name[at - 1] === ' ' ? 3 : 2;
      else if (x.more.includes(w)) n += 1;
      else return 0;
    }
    return n;
  };
  return ALL.map((x) => ({ x, n: rank(x) }))
    .filter((r) => r.n && !skip(r.x.hit.what))
    .sort((a, b) => b.n - a.n || a.x.name.length - b.x.name.length)
    .slice(0, limit)
    .map((r) => r.x.hit);
}
