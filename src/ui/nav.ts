import type { HelpId } from '../help/content.ts';
import type { IconName } from './Icon.tsx';

// Mapa aplikacji: moduły, ich zakładki i szybkie panele. Jedyne miejsce, w którym opisana jest struktura menu.
// Drzewo dla ludzi: docs/MENU_TREE.md. Test tests/nav.test.mjs pilnuje, żeby oba się zgadzały.

export const MODULES = {
  sounds: { name: 'Brzmienia', icon: 'note', d: 'Zestawy i instrumenty' },
  create: { name: 'Kreator', icon: 'tune', d: 'Własny dźwięk' },
  motion: { name: 'Motion', icon: 'motion', d: 'Kontrolery TRIKI' },
  look: { name: 'Wizualizacje', icon: 'look', d: 'Motywy i kolory' },
  studio: { name: 'Studio', icon: 'studio', d: 'Nagrania i looper' },
  settings: { name: 'Ustawienia', icon: 'gear', d: 'Dźwięk, ekran, pomoc' }
} as const satisfies Record<string, { name: string; icon: IconName; d: string }>;
export type ModuleId = keyof typeof MODULES;

interface TabDef {
  module: ModuleId;
  name: string;
  /** Pasek „Przed / Teraz”: strona zmienia brzmienie lub obraz. */
  listen?: boolean;
  /** Szybki panel nad instrumentem. Nie ma go wśród zakładek modułu. */
  quick?: boolean;
  help?: HelpId;
}
export const TABS = {
  library: { module: 'sounds', name: 'Biblioteka', listen: true, help: 'masters' },
  favs: { module: 'sounds', name: 'Ulubione', listen: true, help: 'favorites' },
  recent: { module: 'sounds', name: 'Ostatnie', listen: true, help: 'favorites' },
  own: { module: 'sounds', name: 'Moje', listen: true, help: 'masters' },
  random: { module: 'sounds', name: 'Generator', listen: true, help: 'generator' },

  easy: { module: 'create', name: 'Krok po kroku', listen: true, help: 'wizard' },
  source: { module: 'create', name: 'Źródło', listen: true, help: 'patch.eng' },
  layers: { module: 'create', name: 'Warstwy', listen: true, help: 'layers' },
  shape: { module: 'create', name: 'ADSR i filtr', listen: true, help: 'patch.cut' },
  mod: { module: 'create', name: 'Modulacja', listen: true, help: 'matrix' },
  fx: { module: 'create', name: 'Efekty', listen: true, help: 'racks' },
  play: { module: 'create', name: 'Gra i skala', listen: true, help: 'modes' },

  pads: { module: 'motion', name: 'Kontrolery', help: 'motion' },
  mode: { module: 'motion', name: 'Tryb gry', help: 'motion.mode' },
  feel: { module: 'motion', name: 'Ruch i kalibracja', help: 'motion.feel' },
  map: { module: 'motion', name: 'Przypisania', help: 'motion.map' },
  gestures: { module: 'motion', name: 'Gesty', help: 'motion.lab' },
  zones: { module: 'motion', name: 'Strefy', help: 'zones' },
  diag: { module: 'motion', name: 'Diagnostyka', help: 'motion.log' },

  look: { module: 'look', name: 'Motywy', listen: true, help: 'themes' },
  vis: { module: 'look', name: 'Płyn i kolory', listen: true, help: 'themes' },

  studio: { module: 'studio', name: 'Nagrania', help: 'record' },
  looper: { module: 'studio', name: 'Looper', help: 'looper' },

  setup: { module: 'settings', name: 'Ustawienia' },

  qfx: { module: 'create', name: 'Szybkie efekty', listen: true, quick: true, help: 'racks' },
  qmotion: { module: 'motion', name: 'Motion', quick: true, help: 'motion' }
} as const satisfies Record<string, TabDef>;
export type TabId = keyof typeof TABS;
export const tabDef = (id: TabId): TabDef => TABS[id];
export const tabsOf = (m: ModuleId) =>
  (Object.keys(TABS) as TabId[]).filter((id) => TABS[id].module === m && !tabDef(id).quick);
export const homeOf = (m: ModuleId): TabId => tabsOf(m)[0];

/** Pełna wersja szybkiego panelu. */
export const FULL: Partial<Record<TabId, TabId>> = { qfx: 'fx', qmotion: 'pads' };

/** Skróty w centrum nawigacji: rzeczy, których szuka się najczęściej. */
export const SHORTCUTS: readonly (readonly [TabId, string, IconName])[] = [
  ['pads', 'Połącz TRIKI', 'motion'],
  ['feel', 'Kalibracja', 'target'],
  ['fx', 'Efekty', 'fx'],
  ['looper', 'Looper', 'loop'],
  ['studio', 'Nagrania', 'studio'],
  ['zones', 'Strefy', 'zones']
];
