import type { ThemeDef } from '../types.ts';

// Motywy wizualizacji. Nie zmieniają dźwięku.

export const THEMES: ThemeDef[] = [
  {
    id: 'm-theremin',
    name: 'Żar lampy',
    d: 'Cienkie, ciepłe smugi i wyraźne fale.',
    u: 'Pojedyncze melodie.',
    vis: {
      pal: ['#ff7a3c', '#ffd08a', '#ff4f6d', '#fff1cf'],
      bg: '#0a0405',
      life: 2.6,
      curl: 5,
      size: 0.7,
      disp: 0.25,
      bloom: 0.9,
      wave: 1,
      part: 0.25
    }
  },
  {
    id: 'm-harmonic',
    name: 'Laguna',
    d: 'Błękit przechodzący w zieleń, umiarkowane wiry.',
    u: 'Na co dzień.',
    vis: { pal: ['#1f7bff', '#23e0d0', '#b7ff5a', '#ffe14d'], bg: '#020a12', life: 3, curl: 12 }
  },
  {
    id: 'm-ambient',
    name: 'Pastelowa mgła',
    d: 'Duże, miękkie plamy, które długo znikają.',
    u: 'Pady i marzycielskie tła.',
    vis: {
      pal: ['#3a6bd8', '#8fd6e8', '#f3c9b5', '#b693e8'],
      bg: '#05080f',
      life: 7,
      flow: 0.8,
      curl: 4,
      size: 1.8,
      disp: 0.3,
      bloom: 1,
      wave: 0.35,
      part: 0.4
    }
  },
  {
    id: 'm-cosmic',
    name: 'Gwiezdny pył',
    d: 'Gwiazdy, cząsteczki i silne wiry.',
    u: 'Kosmiczne brzmienia.',
    vis: {
      pal: ['#5a2bff', '#ff3fa4', '#36c5ff', '#ffe0a8'],
      bg: '#04020c',
      life: 3.6,
      curl: 24,
      spin: 0.9,
      size: 0.75,
      stars: 1,
      disp: 0.7,
      wave: 0.5,
      part: 1
    }
  },
  {
    id: 'm-bass',
    name: 'Lawa',
    d: 'Ogromne, czerwone smugi i mocne fale.',
    u: 'Bas i ciężkie brzmienia.',
    vis: {
      pal: ['#c40030', '#ff5a1f', '#7a0bff', '#ffb02e'],
      bg: '#080104',
      life: 2.2,
      flow: 2.2,
      curl: 8,
      size: 2.3,
      disp: 0.5,
      bloom: 0.7,
      wave: 1.6,
      part: 0.3
    }
  },
  {
    id: 'm-psychedelic',
    name: 'Kalejdoskop',
    d: 'Sześć osi symetrii i kontury.',
    u: 'Trans.',
    vis: {
      pal: ['#ff2bd6', '#ffe600', '#00f0a8', '#5b3bff'],
      bg: '#08010c',
      life: 3.4,
      curl: 34,
      spin: 1.6,
      size: 0.8,
      sym: 6,
      ink: 0.45,
      disp: 1,
      part: 0.5
    }
  },
  {
    id: 'm-rhythm',
    name: 'Puls neonu',
    d: 'Szybko gasnące smugi na siatce.',
    u: 'Rytmy.',
    vis: {
      pal: ['#00e5ff', '#ff2e63', '#f9f871', '#8a5cff'],
      bg: '#04040a',
      life: 1.5,
      flow: 2.6,
      curl: 10,
      size: 1.2,
      grid: 0.5,
      bloom: 0.9,
      wave: 1.4,
      part: 0.9
    }
  },
  {
    id: 'm-experimental',
    name: 'Laboratorium',
    d: 'Ostre rozszczepienie barw i kontury.',
    u: 'Próby.',
    vis: {
      pal: ['#e8e8e8', '#ff5400', '#00ffc2', '#4a4aff'],
      bg: '#050505',
      life: 2.4,
      curl: 26,
      size: 0.8,
      ink: 0.25,
      grid: 0.2,
      disp: 1.2,
      part: 1
    }
  },
  {
    id: 'aurora',
    name: 'Zorza',
    d: 'Zielone i fioletowe wstęgi unoszące się w górę.',
    u: 'Spokojne tła.',
    vis: {
      pal: ['#12e28a', '#28c9ff', '#8d5bff', '#e6ff9c'],
      bg: '#020a10',
      life: 5.5,
      flow: 1.1,
      curl: 9,
      buoy: 0.35,
      size: 1.5,
      stars: 0.35,
      disp: 0.3,
      bloom: 1.05,
      wave: 0.4,
      part: 0.4
    }
  },
  {
    id: 'ocean',
    name: 'Głębina',
    d: 'Granat, turkus i falująca powierzchnia.',
    u: 'Miękki ambient.',
    vis: {
      pal: ['#0030a8', '#0090c9', '#1fe0c0', '#bdf6ff'],
      bg: '#000814',
      life: 5,
      flow: 0.9,
      curl: 8,
      buoy: -0.12,
      size: 1.4,
      disp: 0.55,
      bloom: 0.7,
      wave: 1.5,
      part: 0.5
    }
  },
  {
    id: 'nebula',
    name: 'Mgławica',
    d: 'Róż i pomarańcz wśród gwiazd.',
    u: 'Ambient.',
    vis: {
      pal: ['#7a1fd0', '#ff4d9d', '#ff9a5c', '#4cc3ff'],
      bg: '#06020e',
      life: 5,
      flow: 1,
      curl: 22,
      spin: 0.8,
      stars: 1,
      disp: 0.7,
      bloom: 1,
      wave: 0.5,
      part: 1
    }
  },
  {
    id: 'acid',
    name: 'Kwas',
    d: 'Limonkowe kontury na czerni.',
    u: 'Acid, techno.',
    vis: {
      pal: ['#c8ff00', '#39ff14', '#fff200', '#00ffa2'],
      bg: '#030700',
      life: 1.9,
      flow: 2.4,
      curl: 24,
      ink: 0.9,
      disp: 0.5,
      bloom: 0.9,
      wave: 0.9,
      part: 0.3
    }
  },
  {
    id: 'plasma',
    name: 'Plazma',
    d: 'Gwałtowne wiry fioletu i różu.',
    u: 'Energiczne granie.',
    vis: {
      pal: ['#6a00ff', '#ff00c8', '#00b7ff', '#ffffff'],
      bg: '#07010f',
      life: 1.8,
      flow: 2.6,
      curl: 38,
      spin: 1.2,
      size: 0.75,
      disp: 0.9,
      bloom: 1.2,
      part: 0.7
    }
  },
  {
    id: 'metal',
    name: 'Ciekły metal',
    d: 'Lustrzana powierzchnia zamiast barwnych smug.',
    u: 'Dzwony i metal.',
    vis: {
      pal: ['#8c98a8', '#d9e2ec', '#6f7f96', '#ffd9b0'],
      bg: '#06070a',
      life: 4.2,
      flow: 1.4,
      curl: 5,
      size: 1.6,
      metal: 1,
      disp: 0.35,
      bloom: 0.45,
      wave: 1.3,
      part: 0.1
    }
  },
  {
    id: 'fire',
    name: 'Ogień',
    d: 'Płomienie ciągnące w górę i iskry.',
    u: 'Agresywne brzmienia.',
    vis: {
      pal: ['#d91400', '#ff5a00', '#ffb300', '#fff0b0'],
      bg: '#0a0200',
      life: 1.6,
      flow: 1.8,
      curl: 30,
      spin: 0.3,
      buoy: 1.6,
      size: 1.2,
      disp: 0.25,
      bloom: 1.1,
      wave: 0.4,
      part: 1.2
    }
  },
  {
    id: 'zen',
    name: 'Tusz na wodzie',
    d: 'Stonowane barwy, prawie bez wirów, szerokie fale.',
    u: 'Medytacja.',
    vis: {
      pal: ['#dfe8e2', '#8fb8a8', '#e0b8a0', '#f6efe0'],
      bg: '#0a0d0c',
      life: 5,
      flow: 0.7,
      curl: 2,
      size: 1.1,
      disp: 0.15,
      bloom: 0.5,
      wave: 2.2,
      part: 0.15
    }
  },
  {
    id: 'cyber',
    name: 'Neonowa siatka',
    d: 'Siatka uginająca się pod palcem.',
    u: 'Synthwave.',
    vis: {
      pal: ['#ff1f7a', '#00e8ff', '#fcee0a', '#9a3bff'],
      bg: '#060310',
      life: 1.7,
      flow: 2.4,
      curl: 12,
      size: 1.2,
      grid: 1,
      disp: 1.4,
      bloom: 1.1,
      wave: 1.2,
      part: 0.5
    }
  },
  {
    id: 'dark',
    name: 'Ciemna materia',
    d: 'Przygaszone fiolety i przyciąganie do palca.',
    u: 'Mroczne tła.',
    vis: {
      pal: ['#1c1f3a', '#4b2a7a', '#7d8bb0', '#d4284f'],
      bg: '#010104',
      life: 4,
      flow: 0.9,
      curl: 24,
      spin: 0.9,
      pull: 0.5,
      size: 0.7,
      stars: 0.7,
      disp: 0.8,
      bloom: 0.6,
      wave: 0.5,
      part: 0.8
    }
  },
  {
    id: 'gravity',
    name: 'Czarna dziura',
    d: 'Mocne przyciąganie i rotacja wokół palca.',
    u: 'Ślizgi i drony.',
    vis: {
      pal: ['#ffb84d', '#ff6a3d', '#3e7bff', '#fff6e0'],
      bg: '#03040a',
      life: 3.4,
      flow: 1,
      curl: 12,
      spin: 2.2,
      pull: 1.6,
      size: 0.8,
      stars: 0.9,
      disp: 0.5,
      wave: 0.3,
      part: 1.4
    }
  },
  {
    id: 'dream',
    name: 'Wata cukrowa',
    d: 'Pastele i duża poświata.',
    u: 'Ballady.',
    vis: {
      pal: ['#ff9ecf', '#a8b8ff', '#9af0e0', '#ffe3b0'],
      bg: '#0a0712',
      life: 5,
      flow: 0.9,
      curl: 8,
      size: 1.5,
      disp: 0.6,
      bloom: 1.1,
      wave: 0.5,
      part: 0.7
    }
  },
  {
    id: 'classic',
    name: 'Sepia',
    d: 'Wąska, bursztynowa linia.',
    u: 'Theremin.',
    vis: {
      pal: ['#e8a24a', '#fff0c8', '#c8552b', '#ffd27a'],
      bg: '#0b0603',
      life: 2,
      curl: 3,
      size: 0.5,
      disp: 0.15,
      bloom: 0.75,
      wave: 1.4,
      part: 0.12
    }
  }
];
