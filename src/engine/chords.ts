// Akordy w skali: lista stopni dokładanych do granej nuty. Dzięki temu akord zawsze pasuje do tonacji.

export const CHORDS = {
  none: ['Jedna nuta', []],
  fifth: ['Kwinta', [4]],
  octave: ['Oktawa', [7]],
  triad: ['Trójdźwięk', [2, 4]],
  sus: ['Zawieszony', [3, 4]],
  seventh: ['Septymowy', [2, 4, 6]],
  wide: ['Szeroki', [4, 9]]
} as const satisfies Record<string, readonly [name: string, degrees: readonly number[]]>;
export type ChordId = keyof typeof CHORDS;
/** W pentatonice stopni jest mniej, więc tercja i kwinta wypadają gdzie indziej. */
export const chordOf = (id: ChordId, notes: number): readonly number[] =>
  CHORDS[id][1].map((d) => (notes >= 7 ? d : Math.max(1, Math.round((d * notes) / 7))));
