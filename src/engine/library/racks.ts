import type { RackDef } from '../types.ts';

// Zestawy efektów: wspólny tor za wszystkimi warstwami.

export const RACKS: RackDef[] = [
  { id: 'dry', name: 'Bez efektów', d: 'Żadnych efektów.', u: 'Sprawdzanie samego instrumentu, bas.', fx: { rev: 0 } },
  {
    id: 'room',
    name: 'Reverb Room',
    d: 'Bardzo krótki, naturalny pogłos.',
    u: 'Perkusja, klawisze.',
    fx: { rev: 0.18, revT: 0.7 }
  },
  {
    id: 'hall',
    name: 'Reverb Hall',
    d: 'Czysty pogłos dużej sali.',
    u: 'Smyczki, fortepian, dzwony.',
    fx: { rev: 0.42, revT: 3.2, hp: 60 }
  },
  {
    id: 'cathedral',
    name: 'Reverb Cathedral',
    d: 'Siedmiosekundowy pogłos z przyciemnioną górą.',
    u: 'Chór, organy.',
    fx: { rev: 0.62, revT: 6.8, hp: 110, lp: 9000 }
  },
  {
    id: 'slap',
    name: 'Slapback',
    d: 'Jedno szybkie odbicie.',
    u: 'Gitara, klawinet, wokal.',
    fx: { echo: 0.42, echoT: 0.11, echoFb: 0.12, rev: 0.1, revT: 1 }
  },
  {
    id: 'dub',
    name: 'Dub Delay',
    d: 'Ciemne echo, które długo krąży.',
    u: 'Bas i akcenty perkusyjne.',
    fx: { echo: 0.6, echoT: 0.56, echoFb: 0.6, lp: 7000, rev: 0.25, revT: 2.4 }
  },
  {
    id: 'pingpong',
    name: 'Ping-pong Delay',
    d: 'Ósemki skaczące między kanałami.',
    u: 'Krótkie dźwięki, pluck.',
    fx: { delay: 0.55, delDiv: 0.5, delFb: 0.52, rev: 0.15, revT: 1.6 }
  },
  {
    id: 'lofi',
    name: 'Lo-fi',
    d: 'Zmniejszona rozdzielczość i wąskie pasmo.',
    u: 'Klawisze, pozytywka.',
    fx: { crush: 0.55, lp: 4200, hp: 140, drive: 0.15, chorus: 0.2, rev: 0.15, revT: 1.2 }
  },
  {
    id: 'bit',
    name: 'Bitcrusher',
    d: 'Mocna redukcja bitów bez pogłosu.',
    u: 'Retro, konsola.',
    fx: { crush: 0.95, rev: 0 }
  },
  {
    id: 'phaser',
    name: 'Phaser',
    d: 'Ruchome wcięcia w widmie.',
    u: 'Elektryczne pianino, struny.',
    fx: { phas: 0.8, rev: 0.25, revT: 2 }
  },
  {
    id: 'stack',
    name: 'Distortion',
    d: 'Bardzo mocny przester.',
    u: 'Lead, kwinty.',
    fx: { drive: 0.85, lp: 6500, hp: 90, rev: 0.18, revT: 1.3 }
  },
  {
    id: 'shimmer',
    name: 'Chorus',
    d: 'Chorus z phaserem i pogłosem.',
    u: 'Pady, chór.',
    fx: { chorus: 0.95, phas: 0.3, rev: 0.5, revT: 4.2, hp: 140 }
  },
  {
    id: 'm-theremin',
    name: 'Mała sala',
    d: 'Krótki pogłos i ślad echa.',
    u: 'Solowe melodie.',
    fx: { echo: 0.12, rev: 0.3, revT: 2.2 }
  },
  {
    id: 'm-harmonic',
    name: 'Scena',
    d: 'Lekki chorus, cichy delay i średni pogłos.',
    u: 'Uniwersalny punkt wyjścia.',
    fx: { chorus: 0.35, delay: 0.2, rev: 0.3 }
  },
  {
    id: 'm-ambient',
    name: 'Przestrzeń',
    d: 'Długi pogłos z wolnym delayem.',
    u: 'Pady i tła.',
    fx: { chorus: 0.5, delay: 0.25, delDiv: 1.5, delFb: 0.5, rev: 0.65, revT: 6 }
  },
  {
    id: 'm-cosmic',
    name: 'Orbita',
    d: 'Długie echo taśmowe i duży pogłos bez dołu.',
    u: 'Dźwięki kosmiczne.',
    fx: { hp: 90, echo: 0.45, echoT: 0.55, echoFb: 0.6, rev: 0.55, revT: 5 }
  },
  {
    id: 'm-bass',
    name: 'Piec basowy',
    d: 'Przester i prawie bez pogłosu.',
    u: 'Basy i niskie riffy.',
    fx: { lp: 9000, drive: 0.35, rev: 0.08, revT: 1.2 }
  },
  {
    id: 'm-psychedelic',
    name: 'Wir',
    d: 'Mocny chorus i gęsty delay.',
    u: 'Transowe motywy.',
    fx: { drive: 0.15, chorus: 0.8, delay: 0.4, delFb: 0.55, rev: 0.35 }
  },
  {
    id: 'm-rhythm',
    name: 'Klub',
    d: 'Delay z kropką i krótki pogłos.',
    u: 'Rytmy i arpeggia.',
    fx: { drive: 0.15, delay: 0.35, delFb: 0.45, rev: 0.18, revT: 1.4 }
  },
  {
    id: 'm-experimental',
    name: 'Pętla taśmowa',
    d: 'Szybkie echo, które długo się powtarza.',
    u: 'Próby i szumy.',
    fx: { drive: 0.2, echo: 0.3, echoT: 0.21, echoFb: 0.62, rev: 0.3 }
  },
  {
    id: 'aurora',
    name: 'Polarna noc',
    d: 'Szeroki chorus, wolny delay i duży pogłos.',
    u: 'Jasne pady.',
    fx: { chorus: 0.6, delay: 0.3, delDiv: 1.5, delFb: 0.5, rev: 0.55, revT: 4.6 }
  },
  {
    id: 'ocean',
    name: 'Pod wodą',
    d: 'Odcięta góra, echo i długi pogłos.',
    u: 'Niskie, miękkie tła.',
    fx: {
      lp: 5200,
      chorus: 0.5,
      delay: 0.25,
      delDiv: 1.5,
      delFb: 0.5,
      echo: 0.3,
      echoT: 0.7,
      echoFb: 0.5,
      rev: 0.6,
      revT: 5.5
    }
  },
  {
    id: 'nebula',
    name: 'Mgławica',
    d: 'Prawie największy pogłos i echo.',
    u: 'Długi ambient.',
    fx: { hp: 90, echo: 0.3, echoT: 0.55, echoFb: 0.6, rev: 0.65, revT: 6 }
  },
  {
    id: 'acid',
    name: 'Magazyn',
    d: 'Mocny przester i krótki delay.',
    u: 'Acid, techno.',
    fx: { drive: 0.5, delay: 0.3, delFb: 0.45, rev: 0.08, revT: 1.4 }
  },
  {
    id: 'plasma',
    name: 'Plazma',
    d: 'Chorus z przesterem.',
    u: 'Gęste melodie.',
    fx: { drive: 0.2, chorus: 0.6, delay: 0.22, rev: 0.3 }
  },
  {
    id: 'metal',
    name: 'Stalowa hala',
    d: 'Średni pogłos i delikatny chorus.',
    u: 'Dzwony, metal.',
    fx: { chorus: 0.25, delay: 0.2, rev: 0.42, revT: 3.6 }
  },
  {
    id: 'fire',
    name: 'Pożar',
    d: 'Ciężki przester z delayem.',
    u: 'Agresywne plamy.',
    fx: { drive: 0.55, chorus: 0.3, delay: 0.25, delFb: 0.55, rev: 0.35 }
  },
  {
    id: 'zen',
    name: 'Kamienny ogród',
    d: 'Czysty, długi pogłos.',
    u: 'Pojedyncze nuty.',
    fx: { chorus: 0.15, delay: 0.15, delDiv: 1.5, delFb: 0.5, rev: 0.55, revT: 4.5 }
  },
  {
    id: 'cyber',
    name: 'Neonowa ulica',
    d: 'Przester, chorus i delay w tempie.',
    u: 'Synthwave.',
    fx: { drive: 0.3, chorus: 0.4, delay: 0.4, delFb: 0.45, revT: 2 }
  },
  {
    id: 'dark',
    name: 'Otchłań',
    d: 'Najdłuższy pogłos z ciemnym przesterem.',
    u: 'Mroczne tła.',
    fx: { hp: 90, drive: 0.25, echo: 0.35, echoT: 0.8, echoFb: 0.6, rev: 0.6, revT: 6.5 }
  },
  {
    id: 'gravity',
    name: 'Studnia',
    d: 'Szybkie echo tuż pod granicą narastania.',
    u: 'Ślizgi.',
    fx: { hp: 90, echo: 0.5, echoT: 0.36, echoFb: 0.66, rev: 0.45, revT: 5 }
  },
  {
    id: 'dream',
    name: 'Kołysanka',
    d: 'Dużo chorusu i miękki delay.',
    u: 'Ballady.',
    fx: { chorus: 0.75, delay: 0.35, delFb: 0.5, rev: 0.5, revT: 4 }
  },
  {
    id: 'classic',
    name: 'Salon z radiem',
    d: 'Niewielkie pomieszczenie.',
    u: 'Theremin solo.',
    fx: { echo: 0.12, rev: 0.22, revT: 1.8 }
  }
];
