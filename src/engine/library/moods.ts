import { PREFIX, SAMPLES } from '../samples.ts';
import type { StyleId } from '../generator.ts';
import type { InstrumentDef } from '../types.ts';
import { CATEGORIES, INSTRUMENTS } from './instruments.ts';

// Podział biblioteki. Kreator zaczyna od instrumentu albo sampla; brzmienia syntetyczne są na stronie Brzmienia.

/** Instrumenty do wyboru w pierwszym kroku kreatora. */
export const FAMILIES: { name: string; ids: string[] }[] = [
  { name: 'Klawisze', ids: ['fortepian', 'elektryczne', 'organy', 'koscielne', 'klawesyn', 'klawinet', 'celesta'] },
  { name: 'Gitary i struny', ids: ['nylon', 'stal', 'gitara', 'palec', 'harfa', 'koto', 'tanpura', 'cymbaly'] },
  { name: 'Smyczki', ids: ['smyczki', 'skrzypce', 'wiolonczela', 'pizzicato', 'tremolo'] },
  { name: 'Dęte', ids: ['bambus', 'okaryna', 'rog', 'didgeridoo'] },
  {
    name: 'Marimba i dzwony',
    ids: ['marimba', 'kalimba', 'dzwonki', 'rurowe', 'dzwon', 'gong', 'misa', 'misakrysztalowa', 'pozytywka']
  },
  { name: 'Perkusja', ids: ['stopa', 'werbel', 'talerz', 'tom', 'konga', 'klocek'] },
  { name: 'Głos', ids: ['aaa', 'ooo', 'mmm', 'mnisi'] }
];
const REAL = new Set(FAMILIES.flatMap((f) => f.ids));
export const isInstrument = (id: string | null) => !!id && (REAL.has(id) || id.startsWith(PREFIX));

export interface Mood {
  id: string;
  name: string;
  masters: string[];
  /** Kategorie brzmień syntetycznych. */
  cats: string[];
  /** Styl generatora dla przycisku „Losuj”. */
  style: StyleId;
}
export const MOODS: Mood[] = [
  {
    id: 'ambient',
    name: 'Ambient',
    masters: ['aurora', 'ocean', 'zen', 'dream', 'misy'],
    cats: ['Ambient', 'Meditation', 'Organic'],
    style: 'ambient'
  },
  { id: 'pad', name: 'Pad', masters: ['nebula', 'katedra'], cats: ['Pads', 'Choir'], style: 'ambient' },
  { id: 'lead', name: 'Lead', masters: ['plasma', 'classic'], cats: ['Synth Lead'], style: 'harmonic' },
  { id: 'bass', name: 'Bas', masters: ['acid', 'drum'], cats: ['Bass'], style: 'aggressive' },
  { id: 'synth', name: 'Synth', masters: ['fire', 'metal'], cats: ['Analog', 'Pluck', 'Bells'], style: 'harmonic' },
  {
    id: 'beat',
    name: 'Rytm',
    masters: ['klub', 'cyber', 'marimby', 'perkusista'],
    cats: ['Percussion'],
    style: 'rhythmic'
  },
  {
    id: 'live',
    name: 'Akustyczne',
    masters: ['wieczor', 'harfista', 'fusion', 'pustynia', 'organy'],
    cats: ['Keys', 'Strings'],
    style: 'harmonic'
  },
  { id: 'film', name: 'Filmowe', masters: ['film', 'cztery', 'dark', 'horror'], cats: ['Cinematic'], style: 'film' },
  { id: 'retro', name: 'Retro', masters: ['gra', 'radio'], cats: ['Retro'], style: 'random' },
  { id: 'fx', name: 'FX', masters: ['gravity', 'kosmodrom'], cats: ['FX', 'Experimental'], style: 'experimental' }
];
export const FAMILY: Record<string, string> = {
  Ambient: 'Ambient',
  Analog: 'Analog',
  Bass: 'Bas',
  Keys: 'Klawisze',
  Strings: 'Smyczki',
  Choir: 'Chór syntetyczny',
  Bells: 'Dzwony syntetyczne',
  Pluck: 'Pluck',
  'Synth Lead': 'Lead',
  Pads: 'Pad',
  Percussion: 'Perkusja',
  Cinematic: 'Filmowe',
  Experimental: 'Eksperymentalne',
  Organic: 'Organiczne',
  Retro: 'Retro',
  Meditation: 'Medytacja',
  FX: 'FX'
};
/** Brzmienia syntetyczne danej kategorii, bez instrumentów z kreatora. */
export const synths = (cat: string): InstrumentDef[] => INSTRUMENTS.filter((i) => i.cat === cat && !REAL.has(i.id));
export const byId = (id: string) => INSTRUMENTS.find((i) => i.id === id)!;

/** Wszystko w jednej liście: sample, instrumenty, potem brzmienia syntetyczne. */
export function allGroups(prefix = '') {
  const row = (i: { id: string; name: string }) => [prefix + i.id, i.name] as const;
  return [
    { label: 'Moje sample', items: SAMPLES.list.map((s) => row({ id: PREFIX + s.id, name: s.name })) },
    ...FAMILIES.map((f) => ({ label: f.name, items: f.ids.map((id) => row(byId(id))) })),
    ...CATEGORIES.map((c) => ({ label: 'Brzmienia: ' + FAMILY[c], items: synths(c).map(row) }))
  ].filter((g) => g.items.length);
}
