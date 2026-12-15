import type { PerfDef } from '../types.ts';

// Tryby gry: jak gest zamienia się w dźwięk. Działają z każdym instrumentem.

export const MODES: PerfDef[] = [
  {
    id: 'theremin',
    name: 'Theremin',
    d: 'Wysokość płynie bez podziału na nuty, a góra ekranu gra głośniej.',
    u: 'Ślizgi, śpiewne solo, efekty.',
    perf: { snap: 0, y: 'volume', dyn: 0.25, swirl: 0.5, glide: 0.05 }
  },
  {
    id: 'harmonic',
    name: 'Harmonic',
    d: 'Każde dotknięcie trafia w nutę wybranej skali. W górę jaśniej.',
    u: 'Melodie i akordy bez fałszywych nut.',
    perf: { snap: 1, y: 'filter', dyn: 0.5, swirl: 0.4, glide: 0.03 }
  },
  {
    id: 'ambient',
    name: 'Ambient',
    d: 'Dźwięk narasta wolniej i długo wybrzmiewa, nuty łączą się ślizgiem.',
    u: 'Tła, improwizacja w wolnym tempie.',
    perf: { snap: 0.96, y: 'filter', dyn: 0.2, swirl: 0.4, glide: 0.18, att: 0.35, rel: 1.6 }
  },
  {
    id: 'cosmic',
    name: 'Cosmic',
    d: 'Nuty tylko lekko przyciągają, oś Y zmienia barwę, a kółka mocno modulują.',
    u: 'Przestrzenne efekty i długie ślizgi.',
    perf: { snap: 0.55, y: 'timbre', dyn: 0.5, swirl: 1, glide: 0.22, rel: 0.8 }
  },
  {
    id: 'bass',
    name: 'Bass',
    d: 'Szybka odpowiedź i filtr pod osią Y. Wysokość zostaje w skali.',
    u: 'Linie basowe. Wybierz instrument z kategorii Bass.',
    perf: { snap: 1, y: 'filter', dyn: 0.6, swirl: 0.4, glide: 0.06 }
  },
  {
    id: 'psychedelic',
    name: 'Psychedelic',
    d: 'Oś Y zmienia barwę, a kręcenie kółek bardzo mocno skręca dźwięk.',
    u: 'Transowe, ruchome motywy.',
    perf: { snap: 0.9, y: 'timbre', dyn: 0.5, swirl: 1.4, glide: 0.04 }
  },
  {
    id: 'rhythm',
    name: 'Rhythm',
    d: 'Przytrzymanie gra pulsy w tempie BPM. Im wyżej palec, tym gęstszy rytm. Dochodzi prosty bęben.',
    u: 'Arpeggia, podkłady, perkusja.',
    perf: { snap: 1, y: 'filter', dyn: 0.4, swirl: 0.4, glide: 0.01, gate: true, beat: 0.7 }
  },
  {
    id: 'strum',
    name: 'Glissando',
    d: 'Przesunięcie palca na następną nutę uderza ją od nowa, jak struny harfy.',
    u: 'Harfa, dzwonki, kalimba, perkusja.',
    perf: { snap: 1, y: 'filter', dyn: 0.6, swirl: 0.2, glide: 0.004, strum: true }
  },
  {
    id: 'experimental',
    name: 'Experimental',
    d: 'Brak przyciągania, oś Y steruje barwą, a szybkość i kółka działają najmocniej.',
    u: 'Szukanie nowych dźwięków.',
    perf: { snap: 0, y: 'timbre', dyn: 0.9, swirl: 2, glide: 0.02 }
  }
];
