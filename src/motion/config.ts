import type { Fx, Perf, Vis } from '../engine/types.ts';
import { clamp, clone } from '../engine/util.ts';
import { SCALES } from '../engine/mapping.ts';
import { CHORDS, type ChordId } from '../engine/chords.ts';
import type { GestureId } from './detect.ts';
import { type FeelConfig, FEELS, PLAIN } from './feel.ts';

// Ustawienia kontrolerów: strony, tryby gry, przypisania i profile. Same dane, bez DOM i dźwięku.

/** Miejsca na kontrolery. Silnik działa na tej liście, więc trzeci kontroler to kolejny wpis. */
export const SIDES = [
  { id: 'L', name: 'Lewy', color: '#19d3ff' },
  { id: 'R', name: 'Prawy', color: '#ff4fd8' }
] as const;
export type SideId = (typeof SIDES)[number]['id'];

export type Axis = 'tiltX' | 'tiltY' | 'twist' | 'speed';
export const AXES: Record<Axis, string> = {
  tiltX: 'Na boki',
  tiltY: 'Przód–tył',
  twist: 'Obrót',
  speed: 'Szybkość'
};

/** Cele przypisań. Każdy zmienia prawdziwy parametr nuty, efektu albo obrazu. */
export const TARGETS = {
  x: 'Pozycja X',
  y: 'Pozycja Y',
  pitch: 'Wysokość (pitch)',
  detune: 'Detune',
  gain: 'Głośność',
  pan: 'Panorama',
  cut: 'Cutoff',
  res: 'Rezonans',
  vib: 'Vibrato',
  fm: 'Głębokość FM',
  morph: 'Barwa',
  'fx.lp': 'Filtr całości',
  'fx.rev': 'Reverb',
  'fx.delay': 'Delay',
  'fx.echo': 'Echo',
  'fx.chorus': 'Chorus',
  'fx.phas': 'Phaser',
  'fx.drive': 'Distortion',
  'fx.crush': 'Bitcrusher',
  'vis.size': 'Siła obrazu',
  tint: 'Kolor obrazu'
} as const;
export type Target = keyof typeof TARGETS;

export interface Route {
  src: Axis;
  /** Ruch tego kontrolera albo drugiego (modulacja krzyżowa). */
  from: 'self' | 'other';
  dst: Target;
  /** -1..1 */
  amt: number;
}

export type Activation = 'hold' | 'toggle' | 'continuous' | 'motion' | 'gesture';
export const ACTIVATIONS: Record<Activation, string> = {
  hold: 'Przycisk',
  toggle: 'Przełącznik',
  continuous: 'Cały czas',
  motion: 'Ruch',
  gesture: 'Gest'
};
export const ACTIONS = {
  none: 'Nic',
  always: 'Zawsze włączone',
  hit: 'Krótka nuta',
  fx: 'Rozbłysk efektów',
  accent: 'Akcent',
  center: 'Ustaw środek',
  next: 'Następny zestaw',
  prev: 'Poprzedni zestaw',
  inst: 'Następny instrument',
  rack: 'Następne efekty',
  theme: 'Następny motyw',
  record: 'Nagrywanie',
  loop: 'Pętla: nagraj, zamknij, włącz',
  dub: 'Pętla: dograj warstwę',
  undo: 'Pętla: cofnij warstwę'
} as const;
export type Action = keyof typeof ACTIONS;
export const GESTURES: Record<GestureId, string> = {
  shake: 'Potrząśnięcie',
  jolt: 'Gwałtowny ruch',
  spinL: 'Obrót w lewo',
  spinR: 'Obrót w prawo',
  double: 'Podwójny klik',
  triple: 'Potrójny klik'
};

/** Ruchy, które można zablokować. Zablokowana oś stoi na środku, a zablokowane gesty nic nie robią. */
export const LOCKS = {
  tiltX: 'Na boki',
  tiltY: 'Przód–tył',
  twist: 'Obrót',
  speed: 'Szybkość',
  gestures: 'Gesty ruchem'
} as const;
export type Lock = keyof typeof LOCKS;
/** Najprostsze sterowanie: zostaje samo przechylanie i przycisk. */
export const EASY_LOCKS: readonly Lock[] = ['twist', 'speed', 'gestures'];

/** note = gra nutę, fx = tylko steruje, drums = uderza, harmony = dogrywa do pierwszego kontrolera. */
export type Role = 'note' | 'fx' | 'drums' | 'harmony';

/** Część ustawień, którą zmienia wybór trybu. */
export interface Play {
  role: Role;
  activation: Activation;
  /** Gest, który uruchamia dźwięk przy aktywacji gestem. */
  trigger: GestureId;
  /** note = przycisk steruje dźwiękiem, inaczej wykonuje akcję. */
  button: Action | 'note';
  gestures: Record<GestureId, Action>;
  routes: Route[];
  perf: Partial<Perf>;
  /** '' = bieżące brzmienie, „i:id” = instrument, „s:id” = zestaw. */
  sound: string;
  /** Instrumenty perkusyjne: przechył w lewo, środek, przechył w prawo. */
  kit: [string, string, string];
  /** Nuty dogrywane do granej: akord w skali. */
  chord: ChordId | 'twist';
  quant: Quant;
}
/** Jak punkt trafia w nuty: sound = tak, jak ustawiono w brzmieniu. */
export const QUANTS = {
  sound: 'Domyślnie',
  free: 'Płynnie',
  chromatic: 'Półtony',
  scale: 'Nuty skali'
} as const;
export type Quant = keyof typeof QUANTS;
export interface HandConfig extends Play, FeelConfig {
  /** Własna tonacja, skala i zakres. null = takie, jak w brzmieniu. */
  root: number | null;
  scale: string | null;
  oct: number | null;
  octs: number | null;
  /** Czas przejścia między nutami w sekundach. null = jak w brzmieniu. */
  glide: number | null;
  vol: number;
  pan: number;
  color: string;
  /** Jaka część ekranu jest w zasięgu. */
  reach: number;
  invX: boolean;
  invY: boolean;
  swap: boolean;
  locks: readonly Lock[];
  /** Próg uderzenia w g i odstęp uderzeń w sekundach. */
  hit: number;
  gap: number;
}
export interface MotionConfig {
  mode: ModeId;
  hands: Record<SideId, HandConfig>;
}
export interface Profile extends MotionConfig {
  id: string;
  name: string;
}

const XY: Route[] = [
  { src: 'tiltX', from: 'self', dst: 'x', amt: 1 },
  { src: 'tiltY', from: 'self', dst: 'y', amt: 1 }
];
const r = (src: Axis, dst: Target, amt: number, from: Route['from'] = 'self'): Route => ({ src, from, dst, amt });
const BASE_PLAY: Play = {
  role: 'note',
  activation: 'hold',
  trigger: 'jolt',
  button: 'note',
  gestures: { shake: 'fx', jolt: 'accent', spinL: 'none', spinR: 'none', double: 'none', triple: 'always' },
  routes: [...XY, r('twist', 'cut', 0.5)],
  perf: {},
  sound: '',
  kit: ['stopa', 'werbel', 'talerz'],
  chord: 'none',
  quant: 'sound'
};
const quiet = { shake: 'none', jolt: 'none', spinL: 'none', spinR: 'none', double: 'none', triple: 'always' } as const;

export type ModeId =
  | 'cursor'
  | 'theremin'
  | 'chords'
  | 'drums'
  | 'fx'
  | 'dual'
  | 'master'
  | 'fluid'
  | 'harmony'
  | 'cross';
export interface ModeDef {
  id: ModeId;
  name: string;
  d: string;
  /** Ile kontrolerów potrzeba, żeby tryb miał sens. */
  need: 1 | 2;
  play: Record<SideId, Partial<Play>>;
  vis?: Partial<Vis>;
}
const both = (p: Partial<Play>) => ({ L: p, R: p });
export const MOTION_MODES: readonly ModeDef[] = [
  {
    id: 'cursor',
    name: 'Air Cursor',
    need: 1,
    d: 'Przechylasz kontroler, a po ekranie jedzie punkt. Przycisk gra jak dotknięcie palcem.',
    play: both({})
  },
  {
    id: 'theremin',
    name: 'Air Theremin',
    need: 1,
    d: 'Płynna wysokość bez skoków między nutami. Przód–tył to głośność, obrót zmienia barwę.',
    play: both({
      activation: 'toggle',
      routes: [...XY, r('twist', 'morph', 1), r('speed', 'vib', 0.3)],
      perf: { snap: 0, y: 'volume', glide: 0.09, gate: false, strum: false },
      quant: 'free'
    })
  },
  {
    id: 'chords',
    name: 'Air Chords',
    need: 1,
    d: 'Na boki wybierasz stopień skali, a przycisk gra cały akord. Obrót przed naciśnięciem zmienia jego rodzaj.',
    play: both({
      chord: 'twist',
      quant: 'scale',
      routes: [...XY, r('speed', 'cut', 0.4)],
      perf: { y: 'volume', glide: 0, gate: false, strum: false }
    })
  },
  {
    id: 'drums',
    name: 'Air Drums',
    need: 1,
    d: 'Machnij jak pałką. Przechył wybiera jeden z trzech bębnów, a siła ruchu głośność.',
    play: {
      L: { role: 'drums', gestures: { ...quiet, triple: 'none' }, kit: ['tom', 'stopa', 'konga'] },
      R: { role: 'drums', gestures: { ...quiet, triple: 'none' }, kit: ['klocek', 'werbel', 'talerz'] }
    }
  },
  {
    id: 'fx',
    name: 'Motion FX',
    need: 1,
    d: 'Grasz palcem na ekranie, a kontroler steruje efektami.',
    play: {
      L: {
        role: 'fx',
        activation: 'continuous',
        button: 'fx',
        gestures: { ...quiet, shake: 'fx' },
        routes: [r('tiltX', 'fx.lp', 1), r('tiltY', 'fx.rev', 0.8), r('twist', 'fx.phas', 0.8)]
      },
      R: {
        role: 'fx',
        activation: 'continuous',
        button: 'fx',
        gestures: { ...quiet, shake: 'fx' },
        routes: [r('tiltX', 'fx.delay', 0.7), r('tiltY', 'fx.echo', 0.7), r('twist', 'fx.drive', 0.6)]
      }
    }
  },
  {
    id: 'dual',
    name: 'Dual Instrument',
    need: 2,
    d: 'Każda ręka gra innym instrumentem i ma własny punkt na ekranie.',
    play: { L: { sound: 'i:sub' }, R: { sound: 'i:superlead' } }
  },
  {
    id: 'master',
    name: 'Master & FX',
    need: 2,
    d: 'Lewy kontroler gra, prawy zmienia jego brzmienie i efekty.',
    play: {
      L: {
        routes: [...XY, r('tiltX', 'cut', 1, 'other'), r('tiltY', 'vib', 0.8, 'other'), r('twist', 'fm', 0.8, 'other')]
      },
      R: {
        role: 'fx',
        activation: 'continuous',
        button: 'fx',
        gestures: { ...quiet, shake: 'fx' },
        routes: [r('tiltY', 'fx.rev', 0.6), r('speed', 'fx.delay', 0.5)]
      }
    }
  },
  {
    id: 'fluid',
    name: 'Dual Fluid',
    need: 2,
    d: 'Dwa punkty stale mieszają jedną ciecz i grają. Przód–tył to głośność.',
    play: both({
      activation: 'continuous',
      button: 'accent',
      routes: [...XY, r('speed', 'vis.size', 0.8), r('twist', 'tint', 1)],
      perf: { y: 'volume', glide: 0.12, gate: false }
    }),
    vis: { flow: 2.4, life: 4.5 }
  },
  {
    id: 'harmony',
    name: 'Harmony',
    need: 2,
    d: 'Lewy gra melodię, prawy dokłada tercję, kwintę, akord albo oktawę, zależnie od przechyłu.',
    play: {
      L: { perf: { snap: 1, gate: false } },
      R: { role: 'harmony', gestures: { ...quiet }, routes: [r('tiltY', 'gain', 0.8)], perf: { snap: 1, gate: false } }
    }
  },
  {
    id: 'cross',
    name: 'Cross Modulation',
    need: 2,
    d: 'Obie ręce grają, a ruch jednej zmienia brzmienie drugiej.',
    play: {
      L: { routes: [...XY, r('tiltX', 'cut', 0.8, 'other'), r('twist', 'fm', 0.7, 'other')] },
      R: { sound: 'i:fmlead', routes: [...XY, r('tiltY', 'cut', 0.8, 'other'), r('speed', 'vib', 0.7, 'other')] }
    }
  }
];
export const modeOf = (id: string) => MOTION_MODES.find((m) => m.id === id) ?? MOTION_MODES[0];
export const playOf = (mode: string, side: SideId): Play => clone({ ...BASE_PLAY, ...modeOf(mode).play[side] });

export const baseHand = (side: SideId, mode: ModeId = 'cursor'): HandConfig => ({
  ...playOf(mode, side),
  vol: 0.8,
  pan: side === 'L' ? -0.25 : 0.25,
  color: SIDES.find((s) => s.id === side)!.color,
  feel: 'balanced',
  ...FEELS.balanced.v,
  root: null,
  scale: null,
  oct: null,
  octs: null,
  glide: null,
  reach: 1,
  invX: false,
  invY: false,
  swap: false,
  locks: [],
  hit: 1.2,
  gap: 0.11
});
export const baseConfig = (): MotionConfig => ({
  mode: 'cursor',
  hands: Object.fromEntries(SIDES.map((s) => [s.id, baseHand(s.id)])) as Record<SideId, HandConfig>
});
/** Tryb ustawia rolę, aktywację, brzmienie i przypisania. Kalibracja, głośność, panorama i kolor zostają. */
export function withMode(c: MotionConfig, mode: ModeId): MotionConfig {
  const hands = { ...c.hands };
  for (const { id } of SIDES) hands[id] = { ...hands[id], ...playOf(mode, id) };
  return { mode, hands };
}

const oneOf = <T extends string>(v: unknown, set: object, d: T): T =>
  typeof v === 'string' && Object.hasOwn(set, v) ? (v as T) : d;
const within = (v: unknown, a: number, b: number, d: number) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d;
const maybe = (v: unknown, a: number, b: number) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : null;
/**
 * Ustawienia z wersji 0.10 nie mają profilu ruchu. Nieruszane dostają nowy, zrównoważony,
 * a zmienione ręcznie zostają dokładnie takie, jakie były.
 */
function upgrade(h: Partial<HandConfig>): Partial<HandConfig> {
  if (h.feel) return h;
  const same = (['range', 'sens', 'dead', 'smooth'] as const).every((k) => h[k] === undefined || h[k] === PLAIN[k]);
  return same ? { ...h, feel: 'balanced', ...FEELS.balanced.v } : { ...PLAIN, ...h, feel: 'custom' };
}
/** Uzupełnia i prostuje dane z pamięci, także z przyszłych lub uszkodzonych zapisów. */
export function complete(raw: unknown): MotionConfig {
  const o = (raw ?? {}) as Partial<MotionConfig>;
  const mode = modeOf(o.mode ?? '').id;
  const hands = {} as Record<SideId, HandConfig>;
  for (const { id } of SIDES) {
    const d = baseHand(id, mode);
    const h = { ...d, ...upgrade(o.hands?.[id] ?? {}) } as HandConfig;
    hands[id] = {
      role: oneOf(h.role, { note: 1, fx: 1, drums: 1, harmony: 1 }, d.role),
      activation: oneOf(h.activation, ACTIVATIONS, d.activation),
      trigger: oneOf(h.trigger, GESTURES, d.trigger),
      button: h.button === 'note' ? 'note' : oneOf<Action>(h.button, ACTIONS, 'none'),
      gestures: Object.fromEntries(
        (Object.keys(GESTURES) as GestureId[]).map((g) => [g, oneOf<Action>(h.gestures?.[g], ACTIONS, d.gestures[g])])
      ) as Record<GestureId, Action>,
      routes: (Array.isArray(h.routes) ? h.routes : d.routes)
        .filter((x) => x && Object.hasOwn(AXES, x.src) && Object.hasOwn(TARGETS, x.dst))
        .slice(0, 8)
        .map((x) => ({
          src: x.src,
          from: x.from === 'other' ? 'other' : 'self',
          dst: x.dst,
          amt: within(x.amt, -1, 1, 1)
        })),
      perf: h.perf && typeof h.perf === 'object' ? h.perf : {},
      sound: typeof h.sound === 'string' ? h.sound : '',
      kit: Array.isArray(h.kit) && h.kit.length === 3 ? h.kit : d.kit,
      chord: h.chord === 'twist' ? 'twist' : oneOf<ChordId>(h.chord, CHORDS, 'none'),
      quant: oneOf<Quant>(h.quant, QUANTS, d.quant),
      root: maybe(h.root, 0, 11),
      scale: typeof h.scale === 'string' && Object.hasOwn(SCALES, h.scale) ? h.scale : null,
      oct: maybe(h.oct, 1, 5),
      octs: maybe(h.octs, 1, 5),
      glide: maybe(h.glide, 0, 0.6),
      feel: oneOf(h.feel, { ...FEELS, custom: 1 }, 'custom'),
      curve: within(h.curve, 0, 1, d.curve),
      accel: within(h.accel, 0, 1, d.accel),
      limit: within(h.limit, 0, 8, d.limit),
      predict: within(h.predict, 0, 40, 0),
      vol: within(h.vol, 0, 1, d.vol),
      pan: within(h.pan, -1, 1, d.pan),
      color: /^#[0-9a-f]{6}$/i.test(h.color) ? h.color : d.color,
      range: within(h.range, 15, 80, d.range),
      sens: within(h.sens, 0.3, 3, d.sens),
      dead: within(h.dead, 0, 0.3, d.dead),
      smooth: within(h.smooth, 0, 1, d.smooth),
      reach: within(h.reach, 0.2, 1, d.reach),
      invX: h.invX === true,
      invY: h.invY === true,
      swap: h.swap === true,
      locks: (Object.keys(LOCKS) as Lock[]).filter((k) => Array.isArray(h.locks) && h.locks.includes(k)),
      hit: within(h.hit, 0.4, 4, d.hit),
      gap: within(h.gap, 0.05, 0.5, d.gap)
    };
  }
  return { mode, hands };
}

export interface FxMod {
  dst: Target;
  /** Wychylenie razy siła przypisania, -1..1. */
  u: number;
}
const EXTRA: Partial<Record<Target, number>> = { 'fx.drive': 0.8, 'fx.crush': 0.8 };
/**
 * Efekty i obraz pod wpływem ruchu. Punktem wyjścia są ustawienia użytkownika: w pozycji neutralnej nic się nie zmienia,
 * a wychylenie przesuwa wartość w stronę pełnego efektu. Filtr całości zamyka się na boki w obie strony.
 */
export function bend(fx: Fx, vis: Vis, mods: readonly FxMod[], burst = 0): { fx: Partial<Fx>; vis: Partial<Vis> } {
  const f: Partial<Fx> = {};
  const v: Partial<Vis> = {};
  for (const { dst, u } of mods) {
    if (dst === 'fx.lp') {
      const now = f.lp ?? fx.lp;
      f.lp = u < 0 ? Math.max(180, now * 2 ** (u * 5.5)) : now;
      if (u > 0) f.hp = Math.min(2500, Math.max(f.hp ?? fx.hp, 25) * 2 ** (u * 5.5));
    } else if (dst.startsWith('fx.')) {
      const k = dst.slice(3) as 'rev' | 'delay' | 'echo' | 'chorus' | 'phas' | 'drive' | 'crush';
      const now = f[k] ?? fx[k];
      f[k] = u > 0 ? now + (Math.max(now, EXTRA[dst] ?? 1) - now) * u : now * (1 + u);
    } else if (dst === 'vis.size') v.size = clamp((v.size ?? vis.size) * (1 + u * 1.2), 0.2, 3);
  }
  if (burst > 0) {
    f.echo = Math.max(f.echo ?? fx.echo, 0.7 * burst);
    f.rev = Math.max(f.rev ?? fx.rev, 0.8 * burst);
    f.phas = Math.max(f.phas ?? fx.phas, 0.6 * burst);
  }
  return { fx: f, vis: v };
}

/** Cztery odcienie wokół koloru kontrolera, żeby jego ślad w cieczy miał głębię. */
export function paletteOf(hex: string): string[] {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mix = (to: number[], k: number) =>
    '#' +
    c
      .map((x, i) =>
        Math.round(x + (to[i] - x) * k)
          .toString(16)
          .padStart(2, '0')
      )
      .join('');
  return [mix([c[2], c[0], c[1]], 0.35), hex, mix([255, 255, 255], 0.35), mix([c[1], c[2], c[0]], 0.3)];
}
