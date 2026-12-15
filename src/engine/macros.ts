import type { Layer } from './types.ts';
import { clamp } from './util.ts';

// Suwaki kroku „Barwa”: te same parametry, które zna każdy syntezator, ustawiane naraz we wszystkich warstwach.

export interface MacroSound {
  layers: Layer[];
}
interface Macro {
  name: string;
  lo: string;
  hi: string;
  min: number;
  max: number;
  unit: 'hz' | 'sec' | 'num';
  read(l: Layer): number;
  /** Mnoży wartość warstwy, więc proporcje między warstwami zostają. */
  scale(l: Layer, k: number): void;
}
export const MACROS = {
  'macro.cut': {
    name: 'Cutoff',
    lo: 'zamknięty',
    hi: 'otwarty',
    min: 80,
    max: 12000,
    unit: 'hz',
    read: (l) => l.patch.cut * 2 ** l.cut,
    scale: (l, k) => (l.patch.cut *= k)
  },
  'macro.res': {
    name: 'Rezonans',
    lo: 'płaski',
    hi: 'ostry',
    min: 0.5,
    max: 14,
    unit: 'num',
    read: (l) => Math.max(0.0001, l.patch.res),
    scale: (l, k) => (l.patch.res = Math.max(0.0001, l.patch.res) * k)
  },
  'macro.att': {
    name: 'Attack',
    lo: 'natychmiast',
    hi: 'powoli',
    min: 0.002,
    max: 2,
    unit: 'sec',
    read: (l) => Math.max(0.00001, l.patch.a) * l.att,
    scale: (l, k) => (l.patch.a = Math.max(0.00001, l.patch.a) * k)
  },
  'macro.rel': {
    name: 'Release',
    lo: 'krótko',
    hi: 'długo',
    min: 0.05,
    max: 5,
    unit: 'sec',
    read: (l) => Math.max(0.0001, l.patch.r) * l.rel,
    scale: (l, k) => (l.patch.r = Math.max(0.0001, l.patch.r) * k)
  }
} satisfies Record<string, Macro>;
export type MacroId = keyof typeof MACROS;

/** Wartość w jednostkach parametru: średnia geometryczna warstw. */
export function macroRaw(id: MacroId, s: MacroSound) {
  const m: Macro = MACROS[id];
  return Math.exp(s.layers.reduce((a, l) => a + Math.log(m.read(l)), 0) / s.layers.length);
}
export function macroValue(id: MacroId, s: MacroSound) {
  const { min, max } = MACROS[id];
  return clamp(Math.log(macroRaw(id, s) / min) / Math.log(max / min));
}
export function setMacro(id: MacroId, s: MacroSound, v: number) {
  const m: Macro = MACROS[id];
  const k = (m.min * (m.max / m.min) ** v) / macroRaw(id, s);
  for (const l of s.layers) m.scale(l, k);
}
