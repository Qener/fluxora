import type { MasterDef } from '../types.ts';

// Zestawy (Master Presets): instrumenty + tryb gry + efekty + obraz. Pierwsze 13 pochodzi z wersji 0.1.

export const MASTERS: MasterDef[] = [
  {
    id: 'aurora',
    name: 'Aurora',
    d: 'Jasny pad i zielone wstęgi światła.',
    u: 'Pierwsze kroki, spokojne akordy.',
    inst: ['aurora'],
    mode: 'ambient',
    perf: { glide: 0.12 },
    fx: 'aurora',
    vis: 'aurora',
    scale: 'lydian'
  },
  {
    id: 'ocean',
    name: 'Deep Ocean',
    d: 'Niski, miękki i falujący ambient.',
    u: 'Tło do odpoczynku.',
    inst: ['ocean'],
    mode: 'ambient',
    perf: { glide: 0.2 },
    fx: 'ocean',
    vis: 'ocean',
    scale: 'minorPent'
  },
  {
    id: 'nebula',
    name: 'Nebula',
    d: 'Metaliczne tło w wielkiej sali.',
    u: 'Długie, wolne nuty.',
    inst: ['nebula'],
    mode: 'cosmic',
    perf: { snap: 0.9 },
    fx: 'nebula',
    vis: 'nebula',
    scale: 'minor'
  },
  {
    id: 'acid',
    name: 'Acid',
    d: 'Rezonujący bas w tempie.',
    u: 'Przytrzymaj palec i przesuwaj go w górę.',
    inst: ['acid'],
    mode: 'rhythm',
    perf: { dyn: 0.8, glide: 0.05, beat: 0.75 },
    fx: 'acid',
    vis: 'acid',
    scale: 'phrygian'
  },
  {
    id: 'plasma',
    name: 'Plasma',
    d: 'Gęste piły z drżącym filtrem.',
    u: 'Wyraziste melodie.',
    inst: ['plasma'],
    mode: 'harmonic',
    fx: 'plasma',
    vis: 'plasma',
    scale: 'minor'
  },
  {
    id: 'metal',
    name: 'Liquid Metal',
    d: 'Stalowa FM i lustrzany obraz.',
    u: 'Krótkie dotknięcia.',
    inst: ['metal'],
    mode: 'harmonic',
    perf: { y: 'timbre' },
    fx: 'metal',
    vis: 'metal',
    scale: 'dorian'
  },
  {
    id: 'fire',
    name: 'Firestorm',
    d: 'Piły, szum i płomienie.',
    u: 'Głośne plamy.',
    inst: ['fire'],
    mode: 'psychedelic',
    perf: { snap: 1 },
    fx: 'fire',
    vis: 'fire',
    scale: 'harmMinor'
  },
  {
    id: 'zen',
    name: 'Zen',
    d: 'Czyste sinusy w skali Hirajoshi.',
    u: 'Pojedyncze nuty z długą przerwą.',
    inst: ['zen'],
    mode: 'ambient',
    perf: { snap: 1, glide: 0.08 },
    fx: 'zen',
    vis: 'zen',
    scale: 'hirajoshi'
  },
  {
    id: 'cyber',
    name: 'Cyberpunk',
    d: 'Arpeggio i neonowa siatka.',
    u: 'Rytm z jednego palca.',
    inst: ['cyber'],
    mode: 'rhythm',
    perf: { beat: 1 },
    fx: 'cyber',
    vis: 'cyber',
    scale: 'minor'
  },
  {
    id: 'dark',
    name: 'Dark Matter',
    d: 'Niski ton w ogromnym pogłosie.',
    u: 'Napięcie, horror.',
    inst: ['dark'],
    mode: 'cosmic',
    perf: { snap: 0.4 },
    fx: 'dark',
    vis: 'dark',
    scale: 'locrian'
  },
  {
    id: 'gravity',
    name: 'Gravity',
    d: 'Miękkie ślizgi między nutami.',
    u: 'Powolne ruchy w bok.',
    inst: ['gravity'],
    mode: 'cosmic',
    perf: { snap: 0.8, swirl: 1.4, glide: 0.5 },
    fx: 'gravity',
    vis: 'gravity',
    scale: 'wholeTone'
  },
  {
    id: 'dream',
    name: 'Dreamscape',
    d: 'Trójkąty z tremolem i pastele.',
    u: 'Kołysanki.',
    inst: ['dream'],
    mode: 'harmonic',
    fx: 'dream',
    vis: 'dream',
    scale: 'majorPent'
  },
  {
    id: 'classic',
    name: 'Theremin',
    d: 'Sinus, vibrato i bursztynowa smuga.',
    u: 'Melodia jednym palcem.',
    inst: ['classic'],
    mode: 'theremin',
    perf: { glide: 0.07 },
    fx: 'classic',
    vis: 'classic',
    scale: 'chromatic'
  },
  {
    id: 'wieczor',
    name: 'Nocny fortepian',
    d: 'Miękki fortepian z cichym tłem.',
    u: 'Spokojne akordy.',
    inst: ['fortepian', ['jedwab', { gain: 0.45 }]],
    mode: 'harmonic',
    fx: 'hall',
    vis: 'm-ambient',
    scale: 'major',
    bpm: 84
  },
  {
    id: 'film',
    name: 'Finał filmowy',
    d: 'Smyczki, blacha, bas i dzwon.',
    u: 'Wielkie akordy.',
    inst: [
      'smyczki',
      ['epicka', { gain: 0.6 }],
      ['sub', { gain: 0.6, zone: 'low' }],
      ['rurowe', { gain: 0.5, zone: 'high' }]
    ],
    mode: 'harmonic',
    fx: 'hall',
    vis: 'm-bass',
    scale: 'minor',
    bpm: 76
  },
  {
    id: 'cztery',
    name: 'Cztery plany',
    d: 'Bas, tło, dzwon i szum w strefach.',
    u: 'Trzymaj palec na dole i dotykaj góry.',
    inst: [
      ['sub', { gain: 0.8, zone: 'low' }],
      ['cieply', { gain: 0.7 }],
      ['krysztal', { gain: 0.45, zone: 'high', pan: 0.3 }],
      ['mgla', { gain: 0.5 }]
    ],
    mode: 'ambient',
    fx: 'm-ambient',
    vis: 'nebula',
    scale: 'dorian',
    bpm: 70
  },
  {
    id: 'katedra',
    name: 'Chór w katedrze',
    d: 'Chór z organami.',
    u: 'Wolne akordy.',
    inst: ['aaa', ['koscielne', { gain: 0.4, trans: -12 }]],
    mode: 'ambient',
    fx: 'cathedral',
    vis: 'zen',
    scale: 'minor',
    bpm: 60
  },
  {
    id: 'harfista',
    name: 'Harfa i celesta',
    d: 'Przesuń palcem po strunach.',
    u: 'Glissanda.',
    inst: ['harfa', ['celesta', { gain: 0.4, trans: 12 }]],
    mode: 'strum',
    fx: 'hall',
    vis: 'dream',
    scale: 'majorPent',
    bpm: 90
  },
  {
    id: 'pustynia',
    name: 'Pustynna struna',
    d: 'Tanpura i bambusowy flet.',
    u: 'Burdon jednym palcem, melodia drugim.',
    inst: [
      ['tanpura', { gain: 0.8, zone: 'f1' }],
      ['bambus', { gain: 0.8, zone: 'f2' }],
      ['skrzypce', { gain: 0.5, zone: 'f3' }]
    ],
    mode: 'harmonic',
    fx: 'cathedral',
    vis: 'm-theremin',
    scale: 'phrygian',
    bpm: 72
  },
  {
    id: 'klub',
    name: 'Klub nocny',
    d: 'Elektroniczny pluck z subbasem.',
    u: 'Przytrzymaj kilka palców.',
    inst: ['plum', ['sub', { gain: 0.7, trans: -12, zone: 'low' }]],
    mode: 'rhythm',
    fx: 'pingpong',
    vis: 'cyber',
    scale: 'minor',
    bpm: 124
  },
  {
    id: 'perkusista',
    name: 'Perkusja',
    d: 'Każdy palec gra inny bęben.',
    u: 'Kolejne palce: stopa, werbel, tom, talerz.',
    inst: [
      ['stopa', { zone: 'f1' }],
      ['werbel', { zone: 'f2', gain: 0.8 }],
      ['tom', { zone: 'f3' }],
      ['talerz', { zone: 'f4', gain: 0.6 }]
    ],
    mode: 'rhythm',
    fx: 'room',
    vis: 'm-rhythm',
    scale: 'minorPent',
    bpm: 112
  },
  {
    id: 'gra',
    name: 'Poziom drugi',
    d: 'Konsola i automat do gier.',
    u: 'Szybkie melodie.',
    inst: ['konsola', ['arcade', { gain: 0.5, zone: 'right' }]],
    mode: 'harmonic',
    fx: 'bit',
    vis: 'cyber',
    scale: 'majorPent',
    bpm: 140
  },
  {
    id: 'marimby',
    name: 'Deszczowy las',
    d: 'Marimba, kalimba i krople wody.',
    u: 'Wzory trzema palcami.',
    inst: ['marimba', ['kalimba', { gain: 0.7, zone: 'high' }], ['krople', { gain: 0.35, trans: 12 }]],
    mode: 'rhythm',
    fx: 'room',
    vis: 'm-harmonic',
    scale: 'majorPent',
    bpm: 104
  },
  {
    id: 'organy',
    name: 'Rockowe organy',
    d: 'Wirujące organy z przesterem.',
    u: 'Akordy, riffy.',
    inst: ['organy'],
    mode: 'harmonic',
    fx: 'stack',
    vis: 'fire',
    scale: 'blues',
    bpm: 118
  },
  {
    id: 'drum',
    name: 'Drum and bass',
    d: 'Reese z dzwonkami FM.',
    u: 'Dół ekranu to bas.',
    inst: [
      ['reese', { zone: 'low' }],
      ['fmpluck', { gain: 0.6, zone: 'high' }]
    ],
    mode: 'bass',
    fx: 'dub',
    vis: 'm-bass',
    scale: 'minor',
    bpm: 172
  },
  {
    id: 'horror',
    name: 'Pusty statek',
    d: 'Burdon, szept i jęcząca stal.',
    u: 'Długie dotknięcia.',
    inst: ['burdon', ['szept', { gain: 0.5 }], ['stalowy', { gain: 0.5, zone: 'high' }]],
    mode: 'cosmic',
    fx: 'dark',
    vis: 'dark',
    scale: 'locrian',
    bpm: 60
  },
  {
    id: 'misy',
    name: 'Misy i oddech',
    d: 'Misa dźwiękowa na tle powolnego szumu.',
    u: 'Jedna nuta co kilka oddechów.',
    inst: ['misa', ['oddech', { gain: 0.4 }]],
    mode: 'ambient',
    fx: 'zen',
    vis: 'zen',
    scale: 'hirajoshi',
    bpm: 60
  },
  {
    id: 'radio',
    name: 'Stacja nocna',
    d: 'Stare radio, trzaski i taśma.',
    u: 'Nostalgiczne akordy.',
    inst: ['tasmowe', ['radio', { gain: 0.35 }], ['ogien', { gain: 0.3 }]],
    mode: 'harmonic',
    fx: 'lofi',
    vis: 'classic',
    scale: 'major',
    bpm: 78
  },
  {
    id: 'fusion',
    name: 'Elektryczne trio',
    d: 'Pianino elektryczne i bas.',
    u: 'Lewa połowa to bas, prawa akordy.',
    inst: [
      ['palec', { zone: 'left' }],
      ['elektryczne', { zone: 'right' }]
    ],
    mode: 'harmonic',
    fx: 'phaser',
    vis: 'm-harmonic',
    scale: 'dorian',
    bpm: 96
  },
  {
    id: 'kosmodrom',
    name: 'Kosmodrom',
    d: 'Silnik statku i rozmowa maszyn.',
    u: 'Szybkie ruchy otwierają filtr.',
    inst: ['silnik', ['komputer', { gain: 0.4, zone: 'high' }]],
    mode: 'experimental',
    fx: 'm-cosmic',
    vis: 'gravity',
    scale: 'wholeTone',
    bpm: 100
  }
];
