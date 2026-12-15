import type { AppState, KeyValueStorage, Mode, Patch, Preset, SoundSet } from './types.ts';
import { clone } from './util.ts';
// Dane brzmień. Program = patch (głos) + fx (efekty) + vis (obraz) + tonal (skala).

type Part = 'patch' | 'fx' | 'vis';

export const BASE: Pick<SoundSet, Part> = {
  patch: {
    o1: 'sine',
    o2: 'triangle',
    o3: 'sawtooth',
    l1: 1,
    l2: 0,
    l3: 0,
    s2: 0,
    s3: 0,
    d2: 7,
    d3: -7,
    noise: 0,
    fmR: 2,
    fmI: 0,
    a: 0.02,
    d: 0.3,
    s: 0.8,
    r: 0.5,
    cut: 3000,
    res: 1,
    track: 0.4,
    fenv: 0,
    glide: 0.04,
    vibR: 5.2,
    vibD: 0,
    lfoT: 'sine',
    lfoR: 0.4,
    lfoF: 0,
    lfoA: 0,
    lfoP: 0,
    snap: 1,
    y: 'filter',
    dyn: 0.5,
    swirl: 0.4,
    shift: 0,
    gate: false,
    beat: 0,
    gain: 1
  },
  fx: {
    hp: 25,
    lp: 18000,
    drive: 0,
    chorus: 0,
    delay: 0,
    delDiv: 0.75,
    delFb: 0.4,
    echo: 0,
    echoT: 0.42,
    echoFb: 0.45,
    rev: 0.25,
    revT: 2.5
  },
  vis: {
    pal: ['#2b59ff', '#19d3ff', '#7affc4', '#ff4fd8'],
    bg: '#03050c',
    life: 3.2,
    flow: 1.6,
    curl: 14,
    spin: 0.5,
    pull: 0,
    buoy: 0,
    size: 1,
    sym: 1,
    metal: 0,
    ink: 0,
    stars: 0,
    grid: 0,
    disp: 0.4,
    bloom: 0.8,
    wave: 0.6,
    part: 0.6
  }
};

// Tryb = sposób grania + własne brzmienie + własny charakter obrazu.
export const MODES: Record<string, Mode> = {
  theremin: {
    name: 'Theremin',
    desc: 'Płynna wysokość bez nut. W górę głośniej, w dół ciszej.',
    patch: {
      l1: 1,
      l2: 0.18,
      s2: 12,
      d2: 2,
      snap: 0,
      y: 'volume',
      glide: 0.05,
      vibR: 5.6,
      vibD: 14,
      a: 0.06,
      r: 0.35,
      cut: 2600,
      swirl: 0.5,
      dyn: 0.25
    },
    fx: { rev: 0.3, revT: 2.2, echo: 0.12 },
    vis: {
      pal: ['#ff7a3c', '#ffd08a', '#ff4f6d', '#fff1cf'],
      bg: '#0a0405',
      life: 2.6,
      curl: 5,
      size: 0.7,
      disp: 0.25,
      wave: 1,
      part: 0.25,
      bloom: 0.9
    }
  },
  harmonic: {
    name: 'Harmonic',
    desc: 'Każdy dźwięk trafia w wybraną skalę. W górę jaśniej.',
    patch: {
      o1: 'triangle',
      o2: 'sawtooth',
      o3: 'sawtooth',
      l1: 0.8,
      l2: 0.35,
      l3: 0.35,
      d2: 8,
      d3: -8,
      cut: 1800,
      res: 1.5,
      a: 0.015,
      d: 0.5,
      s: 0.65,
      r: 0.7,
      glide: 0.03
    },
    fx: { chorus: 0.35, rev: 0.3, delay: 0.2, delDiv: 0.75 },
    vis: { pal: ['#1f7bff', '#23e0d0', '#b7ff5a', '#ffe14d'], bg: '#020a12', life: 3, curl: 12 }
  },
  ambient: {
    name: 'Ambient',
    desc: 'Powolne narastanie i długie wybrzmiewanie.',
    patch: {
      o1: 'sine',
      o2: 'triangle',
      o3: 'sawtooth',
      l1: 0.8,
      l2: 0.5,
      l3: 0.16,
      s2: 12,
      d3: 9,
      cut: 1100,
      a: 0.7,
      d: 1.5,
      s: 0.9,
      r: 3.2,
      glide: 0.18,
      lfoR: 0.12,
      lfoF: 0.7,
      dyn: 0.2,
      snap: 0.96
    },
    fx: { rev: 0.65, revT: 6, chorus: 0.5, delay: 0.25, delDiv: 1.5, delFb: 0.5 },
    vis: {
      pal: ['#3a6bd8', '#8fd6e8', '#f3c9b5', '#b693e8'],
      bg: '#05080f',
      life: 7,
      flow: 0.8,
      curl: 4,
      size: 1.8,
      bloom: 1,
      wave: 0.35,
      part: 0.4,
      disp: 0.3
    }
  },
  cosmic: {
    name: 'Cosmic',
    desc: 'Przestrzeń kosmiczna: modulacja FM i dalekie echa.',
    patch: {
      o1: 'sine',
      o2: 'sine',
      l1: 1,
      l2: 0.4,
      s2: 19,
      fmR: 1.41,
      fmI: 0.5,
      noise: 0.08,
      a: 0.12,
      r: 2.2,
      glide: 0.22,
      vibD: 8,
      vibR: 3.2,
      lfoR: 0.18,
      lfoP: 14,
      lfoF: 1,
      y: 'timbre',
      snap: 0.55,
      cut: 4200,
      swirl: 1
    },
    fx: { rev: 0.55, revT: 5, echo: 0.45, echoT: 0.55, echoFb: 0.6, hp: 90 },
    vis: {
      pal: ['#5a2bff', '#ff3fa4', '#36c5ff', '#ffe0a8'],
      bg: '#04020c',
      life: 3.6,
      curl: 24,
      spin: 0.9,
      stars: 1,
      size: 0.75,
      disp: 0.7,
      part: 1,
      wave: 0.5
    }
  },
  bass: {
    name: 'Bass',
    desc: 'Głębokie, elektroniczne doły. W górę otwiera filtr.',
    patch: {
      o1: 'sawtooth',
      o2: 'square',
      o3: 'sine',
      l1: 0.6,
      l2: 0.3,
      l3: 0.8,
      s2: -12,
      d2: 4,
      d3: 0,
      shift: -2,
      cut: 420,
      res: 5,
      track: 0.25,
      fenv: 1.6,
      a: 0.006,
      d: 0.35,
      s: 0.7,
      r: 0.22,
      glide: 0.06,
      dyn: 0.6
    },
    fx: { drive: 0.35, rev: 0.08, revT: 1.2, lp: 9000 },
    vis: {
      pal: ['#c40030', '#ff5a1f', '#7a0bff', '#ffb02e'],
      bg: '#080104',
      life: 2.2,
      flow: 2.2,
      curl: 8,
      size: 2.3,
      bloom: 0.7,
      wave: 1.6,
      part: 0.3,
      disp: 0.5
    }
  },
  psychedelic: {
    name: 'Psychedelic',
    desc: 'Barwa faluje, kręcenie kółek skręca dźwięk.',
    patch: {
      o1: 'sawtooth',
      o2: 'square',
      o3: 'triangle',
      l1: 0.5,
      l2: 0.3,
      l3: 0.4,
      s2: 7,
      s3: 12,
      d2: 12,
      fmR: 3,
      fmI: 0.35,
      cut: 1500,
      res: 7,
      lfoT: 'triangle',
      lfoR: 3.1,
      lfoF: 1.6,
      lfoA: 0.25,
      vibD: 12,
      vibR: 6.5,
      r: 0.9,
      y: 'timbre',
      snap: 0.9,
      swirl: 1.4
    },
    fx: { chorus: 0.8, delay: 0.4, delDiv: 0.75, delFb: 0.55, rev: 0.35, drive: 0.15 },
    vis: {
      pal: ['#ff2bd6', '#ffe600', '#00f0a8', '#5b3bff'],
      bg: '#08010c',
      life: 3.4,
      curl: 34,
      spin: 1.6,
      sym: 6,
      ink: 0.45,
      disp: 1,
      size: 0.8,
      part: 0.5
    }
  },
  rhythm: {
    name: 'Rhythm',
    desc: 'Przytrzymaj: pulsy w tempie BPM. Im wyżej, tym gęściej.',
    patch: {
      o1: 'square',
      o2: 'sawtooth',
      l1: 0.45,
      l2: 0.5,
      d2: 9,
      cut: 900,
      res: 6,
      fenv: 2.4,
      a: 0.003,
      d: 0.16,
      s: 0,
      r: 0.15,
      gate: true,
      beat: 0.7,
      y: 'filter',
      glide: 0.01,
      dyn: 0.4
    },
    fx: { delay: 0.35, delDiv: 0.75, delFb: 0.45, rev: 0.18, revT: 1.4, drive: 0.15 },
    vis: {
      pal: ['#00e5ff', '#ff2e63', '#f9f871', '#8a5cff'],
      bg: '#04040a',
      life: 1.5,
      flow: 2.6,
      curl: 10,
      size: 1.2,
      grid: 0.5,
      wave: 1.4,
      part: 0.9,
      bloom: 0.9
    }
  },
  experimental: {
    name: 'Experimental',
    desc: 'Otwarta synteza FM i szum. Zmień ją w zakładce Dźwięk.',
    patch: {
      o1: 'sine',
      o2: 'square',
      o3: 'sawtooth',
      l1: 0.8,
      l2: 0.2,
      l3: 0,
      s2: -12,
      fmR: 2.76,
      fmI: 1.2,
      noise: 0.25,
      cut: 5200,
      res: 4,
      a: 0.01,
      d: 0.6,
      s: 0.6,
      r: 0.8,
      snap: 0,
      y: 'timbre',
      swirl: 2,
      lfoT: 'square',
      lfoR: 2.4,
      lfoF: 0.8,
      dyn: 0.9,
      glide: 0.02,
      gain: 1.5
    },
    fx: { rev: 0.3, echo: 0.3, echoT: 0.21, echoFb: 0.62, drive: 0.2 },
    vis: {
      pal: ['#e8e8e8', '#ff5400', '#00ffc2', '#4a4aff'],
      bg: '#050505',
      life: 2.4,
      curl: 26,
      ink: 0.25,
      disp: 1.2,
      grid: 0.2,
      part: 1,
      size: 0.8
    }
  }
};

export const PRESETS: Preset[] = [
  {
    id: 'aurora',
    name: 'Aurora',
    mode: 'ambient',
    scale: 'lydian',
    patch: {
      o2: 'triangle',
      l2: 0.55,
      l3: 0.24,
      s3: 12,
      cut: 1700,
      a: 0.28,
      r: 2.4,
      lfoR: 0.2,
      lfoF: 0.9,
      glide: 0.12,
      vibD: 5
    },
    fx: { rev: 0.55, revT: 4.6, chorus: 0.6, delay: 0.3 },
    vis: {
      pal: ['#12e28a', '#28c9ff', '#8d5bff', '#e6ff9c'],
      bg: '#020a10',
      life: 5.5,
      flow: 1.1,
      curl: 9,
      buoy: 0.35,
      size: 1.5,
      bloom: 1.05,
      stars: 0.35,
      wave: 0.4
    }
  },
  {
    id: 'ocean',
    name: 'Deep Ocean',
    mode: 'ambient',
    scale: 'minorPent',
    patch: {
      o1: 'sine',
      o2: 'sine',
      o3: 'triangle',
      l2: 0.5,
      s2: -12,
      l3: 0.2,
      shift: -1,
      cut: 620,
      a: 0.35,
      r: 2.8,
      noise: 0.07,
      lfoR: 0.09,
      lfoF: 1.2,
      fmR: 1,
      fmI: 0.25,
      glide: 0.2
    },
    fx: { rev: 0.6, revT: 5.5, echo: 0.3, echoT: 0.7, echoFb: 0.5, lp: 5200 },
    vis: {
      pal: ['#0030a8', '#0090c9', '#1fe0c0', '#bdf6ff'],
      bg: '#000814',
      life: 5,
      flow: 0.9,
      curl: 8,
      size: 1.4,
      buoy: -0.12,
      wave: 1.5,
      disp: 0.55,
      part: 0.5,
      bloom: 0.7
    }
  },
  {
    id: 'nebula',
    name: 'Nebula',
    mode: 'cosmic',
    scale: 'minor',
    patch: { l2: 0.5, s2: 7, fmR: 0.5, fmI: 0.7, a: 0.4, r: 3, snap: 0.9, cut: 2600, noise: 0.05 },
    fx: { rev: 0.65, revT: 6, echo: 0.3 },
    vis: {
      pal: ['#7a1fd0', '#ff4d9d', '#ff9a5c', '#4cc3ff'],
      bg: '#06020e',
      life: 5,
      flow: 1,
      curl: 22,
      spin: 0.8,
      size: 1,
      stars: 1,
      part: 1,
      bloom: 1
    }
  },
  {
    id: 'acid',
    name: 'Acid',
    mode: 'rhythm',
    scale: 'phrygian',
    patch: {
      o1: 'sawtooth',
      l1: 0.9,
      l2: 0,
      shift: -1,
      cut: 520,
      res: 15,
      fenv: 2.8,
      d: 0.2,
      glide: 0.05,
      beat: 0.75,
      dyn: 0.8
    },
    fx: { drive: 0.5, delay: 0.3, rev: 0.08 },
    vis: {
      pal: ['#c8ff00', '#39ff14', '#fff200', '#00ffa2'],
      bg: '#030700',
      life: 1.9,
      flow: 2.4,
      curl: 24,
      size: 1,
      ink: 0.9,
      disp: 0.5,
      wave: 0.9,
      part: 0.3,
      grid: 0
    }
  },
  {
    id: 'plasma',
    name: 'Plasma',
    mode: 'harmonic',
    scale: 'minor',
    patch: {
      o1: 'sawtooth',
      o2: 'sawtooth',
      o3: 'square',
      l1: 0.5,
      l2: 0.5,
      l3: 0.25,
      s3: -12,
      d2: 14,
      d3: -11,
      cut: 1600,
      res: 3.5,
      r: 0.6,
      gain: 1.9,
      lfoR: 4.8,
      lfoF: 0.5
    },
    fx: { drive: 0.2, chorus: 0.6, delay: 0.22, rev: 0.3 },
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
    name: 'Liquid Metal',
    mode: 'harmonic',
    scale: 'dorian',
    patch: {
      o1: 'sine',
      o2: 'sine',
      l1: 0.9,
      l2: 0.25,
      s2: 24,
      fmR: 3.5,
      fmI: 0.8,
      a: 0.004,
      d: 0.9,
      s: 0.35,
      r: 1.4,
      cut: 5200,
      gain: 1.35,
      y: 'timbre'
    },
    fx: { rev: 0.42, revT: 3.6, chorus: 0.25 },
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
    name: 'Firestorm',
    mode: 'psychedelic',
    scale: 'harmMinor',
    patch: {
      o1: 'sawtooth',
      o2: 'sawtooth',
      l1: 0.6,
      l2: 0.5,
      s2: 0,
      s3: -12,
      l3: 0.4,
      noise: 0.22,
      fmI: 0.2,
      cut: 1300,
      res: 3,
      lfoR: 7,
      lfoA: 0.2,
      lfoF: 0.7,
      snap: 1,
      r: 0.8
    },
    fx: { drive: 0.55, delay: 0.25, rev: 0.35, chorus: 0.3 },
    vis: {
      pal: ['#d91400', '#ff5a00', '#ffb300', '#fff0b0'],
      bg: '#0a0200',
      life: 1.6,
      flow: 1.8,
      curl: 30,
      spin: 0.3,
      buoy: 1.6,
      sym: 1,
      ink: 0,
      size: 1.2,
      disp: 0.25,
      part: 1.2,
      bloom: 1.1,
      wave: 0.4
    }
  },
  {
    id: 'zen',
    name: 'Zen',
    mode: 'ambient',
    scale: 'hirajoshi',
    patch: {
      o1: 'sine',
      o2: 'sine',
      o3: 'sine',
      l1: 1,
      l2: 0.3,
      l3: 0.12,
      s2: 12,
      s3: 28,
      d2: 2,
      d3: 4,
      cut: 2400,
      a: 0.03,
      d: 2.2,
      s: 0.35,
      r: 3,
      lfoF: 0.2,
      glide: 0.08,
      snap: 1
    },
    fx: { rev: 0.55, revT: 4.5, chorus: 0.15, delay: 0.15, delDiv: 1.5 },
    vis: {
      pal: ['#dfe8e2', '#8fb8a8', '#e0b8a0', '#f6efe0'],
      bg: '#0a0d0c',
      life: 5,
      flow: 0.7,
      curl: 2,
      size: 1.1,
      wave: 2.2,
      disp: 0.15,
      bloom: 0.5,
      part: 0.15
    }
  },
  {
    id: 'cyber',
    name: 'Cyberpunk',
    mode: 'rhythm',
    scale: 'minor',
    patch: {
      o1: 'sawtooth',
      o2: 'sawtooth',
      o3: 'square',
      l1: 0.5,
      l2: 0.5,
      l3: 0.4,
      s3: -12,
      d2: 15,
      cut: 1100,
      res: 4,
      fenv: 2,
      d: 0.22,
      beat: 1
    },
    fx: { drive: 0.3, chorus: 0.4, delay: 0.4, rev: 0.25, revT: 2 },
    vis: {
      pal: ['#ff1f7a', '#00e8ff', '#fcee0a', '#9a3bff'],
      bg: '#060310',
      life: 1.7,
      flow: 2.4,
      curl: 12,
      grid: 1,
      disp: 1.4,
      bloom: 1.1,
      wave: 1.2,
      part: 0.5
    }
  },
  {
    id: 'dark',
    name: 'Dark Matter',
    mode: 'cosmic',
    scale: 'locrian',
    patch: {
      o1: 'triangle',
      o2: 'sine',
      l2: 0.7,
      s2: -12,
      fmR: 0.71,
      fmI: 1.4,
      shift: -2,
      cut: 900,
      res: 3,
      noise: 0.12,
      a: 0.3,
      r: 2.6,
      lfoR: 0.07,
      lfoF: 1.6,
      snap: 0.4
    },
    fx: { rev: 0.6, revT: 6.5, drive: 0.25, echo: 0.35, echoT: 0.8 },
    vis: {
      pal: ['#1c1f3a', '#4b2a7a', '#7d8bb0', '#d4284f'],
      bg: '#010104',
      life: 4,
      flow: 0.9,
      curl: 24,
      pull: 0.5,
      spin: 0.9,
      stars: 0.7,
      size: 0.7,
      disp: 0.8,
      bloom: 0.6,
      part: 0.8
    }
  },
  {
    id: 'gravity',
    name: 'Gravity',
    mode: 'cosmic',
    scale: 'wholeTone',
    patch: { l2: 0.6, s2: 12, fmI: 0.25, glide: 0.5, snap: 0.8, vibD: 4, a: 0.05, r: 1.6, lfoP: 0, swirl: 1.4 },
    fx: { rev: 0.45, echo: 0.5, echoT: 0.36, echoFb: 0.66 },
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
      part: 1.4,
      disp: 0.5,
      wave: 0.3
    }
  },
  {
    id: 'dream',
    name: 'Dreamscape',
    mode: 'harmonic',
    scale: 'majorPent',
    patch: {
      o1: 'triangle',
      o2: 'triangle',
      o3: 'sine',
      l1: 0.7,
      l2: 0.5,
      l3: 0.35,
      s2: 0,
      s3: 12,
      d2: 10,
      a: 0.08,
      d: 0.9,
      s: 0.6,
      r: 1.9,
      cut: 2200,
      lfoR: 2.2,
      lfoA: 0.18
    },
    fx: { chorus: 0.75, rev: 0.5, revT: 4, delay: 0.35, delDiv: 0.75, delFb: 0.5 },
    vis: {
      pal: ['#ff9ecf', '#a8b8ff', '#9af0e0', '#ffe3b0'],
      bg: '#0a0712',
      life: 5,
      flow: 0.9,
      curl: 8,
      size: 1.5,
      bloom: 1.1,
      disp: 0.6,
      part: 0.7,
      wave: 0.5
    }
  },
  {
    id: 'classic',
    name: 'Classic Theremin',
    mode: 'theremin',
    scale: 'chromatic',
    patch: { l1: 1, l2: 0.14, s2: 12, s3: 19, o3: 'sine', l3: 0.05, vibD: 20, vibR: 5.8, glide: 0.07, cut: 2200 },
    fx: { rev: 0.22, revT: 1.8 },
    vis: {
      pal: ['#e8a24a', '#fff0c8', '#c8552b', '#ffd27a'],
      bg: '#0b0603',
      life: 2,
      curl: 3,
      size: 0.5,
      wave: 1.4,
      part: 0.12,
      bloom: 0.75,
      disp: 0.15
    }
  }
];

type Layer = { patch?: Partial<Patch>; fx?: Partial<SoundSet['fx']>; vis?: Partial<SoundSet['vis']> };
const merge = (...layers: Layer[]): Pick<SoundSet, Part> => {
  const one = <K extends Part>(k: K): SoundSet[K] =>
    Object.assign(clone(BASE[k]), ...layers.map((l) => clone(l[k] || {})));
  return { patch: one('patch'), fx: one('fx'), vis: one('vis') };
};

// Preset Manager: składa pełny program z wartości bazowych, trybu i presetu.
export class PresetManager {
  private storage: KeyValueStorage;
  user: Preset[];

  constructor(storage: KeyValueStorage) {
    this.storage = storage;
    this.user = storage.get<Preset[]>('presets', []).filter((p: Preset) => p && p.full);
  }
  all() {
    return [...PRESETS, ...this.user];
  }
  find(id: string | null | undefined) {
    return this.all().find((p) => p.id === id);
  }
  fromMode(mode: string): SoundSet {
    return { mode, presetId: null, ...merge(MODES[mode]) };
  }
  load(id: string | null | undefined): SoundSet | null {
    const p = this.find(id);
    if (!p) return null;
    return { mode: p.mode, presetId: p.id, scale: p.scale, ...(p.full ? merge(p.full) : merge(MODES[p.mode], p)) };
  }
  save(name: string, s: AppState) {
    const p: Preset = {
      id: 'u' + Date.now().toString(36),
      name,
      mode: s.mode,
      scale: s.tonal.scale,
      full: clone({ patch: s.patch, fx: s.fx, vis: s.vis })
    };
    this.user.push(p);
    p.kept = this.storage.set('presets', this.user);
    return p;
  }
  remove(id: string) {
    this.user = this.user.filter((p) => p.id !== id);
    this.storage.set('presets', this.user);
  }
}
