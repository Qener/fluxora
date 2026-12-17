import type { FluxoraCore } from './core.ts';
import { CHORDS, type ChordId, chordOf } from './chords.ts';
import type { Fx, GestureEvent, KeyValueStorage, Mod, Program } from './types.ts';
import { clamp, Emitter } from './util.ts';

// Strefy: pole gry podzielone na prostokąty, każdy z własnym zadaniem. Stoją przed szyną gestów,
// więc działają tak samo dla palca i kontrolera, a do loopera i nagrania trafia już gotowy wynik.

export const ZONES = {
  none: 'Zwykłe granie',
  inst: 'Instrument',
  range: 'Oktawa',
  chord: 'Akord',
  drum: 'Perkusja',
  fx: 'Efekt',
  loop: 'Looper'
} as const;
export type ZoneKind = keyof typeof ZONES;
export const ZONE_FX = {
  rev: 'Reverb',
  delay: 'Delay',
  echo: 'Echo',
  chorus: 'Chorus',
  phas: 'Phaser',
  drive: 'Distortion',
  lp: 'Filtr'
} as const;
export type ZoneFx = keyof typeof ZONE_FX;
export const ZONE_LOOP = {
  loop: 'Nagraj, zamknij, włącz',
  dub: 'Dograj warstwę',
  undo: 'Cofnij warstwę',
  record: 'Nagrywanie'
} as const;
export type ZoneAction = keyof typeof ZONE_LOOP;
export interface Zone {
  kind: ZoneKind;
  /** inst: „i:id” lub „s:id”, drum: id instrumentu, range: oktawy, chord, fx i loop: nazwa z list wyżej. */
  v: string;
}
export interface ZoneConfig {
  on: boolean;
  /** Linie i nazwy na polu gry. */
  show: boolean;
  touch: boolean;
  motion: boolean;
  cols: number;
  rows: number;
  /** Od lewej do prawej, od góry do dołu. */
  cells: Zone[];
}
export const DEFAULT_V: Record<ZoneKind, string> = {
  none: '',
  inst: 'i:fortepian',
  range: '-1',
  chord: 'triad',
  drum: 'stopa',
  fx: 'rev',
  loop: 'loop'
};
export const emptyZone = (): Zone => ({ kind: 'none', v: '' });
export const ZONE_PRESETS: { id: string; name: string; cols: number; rows: number; cells: [ZoneKind, string][] }[] = [
  {
    id: 'split',
    name: 'Bas i melodia',
    cols: 2,
    rows: 1,
    cells: [
      ['inst', 'i:sub'],
      ['none', '']
    ]
  },
  {
    id: 'drums',
    name: 'Perkusja na dole',
    cols: 3,
    rows: 2,
    cells: [
      ['none', ''],
      ['none', ''],
      ['none', ''],
      ['drum', 'stopa'],
      ['drum', 'werbel'],
      ['drum', 'talerz']
    ]
  },
  {
    id: 'fx',
    name: 'Efekty po bokach',
    cols: 3,
    rows: 1,
    cells: [
      ['fx', 'delay'],
      ['none', ''],
      ['fx', 'rev']
    ]
  },
  {
    id: 'chords',
    name: 'Akordy i solo',
    cols: 2,
    rows: 1,
    cells: [
      ['chord', 'triad'],
      ['range', '1']
    ]
  }
];
const num = (v: unknown, a: number, b: number, d: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.round(clamp(v, a, b)) : d;
export function completeZones(raw: unknown): ZoneConfig {
  const o = (raw ?? {}) as Partial<ZoneConfig>;
  const cols = num(o.cols, 1, 4, 2);
  const rows = num(o.rows, 1, 3, 1);
  const cells = Array.isArray(o.cells) ? o.cells : [];
  return {
    on: o.on === true,
    show: o.show !== false,
    touch: o.touch !== false,
    motion: o.motion !== false,
    cols,
    rows,
    cells: Array.from({ length: cols * rows }, (_, i) => {
      const c = cells[i];
      return c && Object.hasOwn(ZONES, c.kind) && typeof c.v === 'string' ? { kind: c.kind, v: c.v } : emptyZone();
    })
  };
}

/** Tyle poza granicą trzeba wyjechać, żeby zmienić strefę: na samej linii nic nie miga. */
const EDGE = 0.012;
export function zoneAt(c: ZoneConfig, x: number, y: number, now = -1) {
  const col = Math.min(c.cols - 1, Math.max(0, Math.floor(x * c.cols)));
  const row = Math.min(c.rows - 1, Math.max(0, Math.floor((1 - y) * c.rows)));
  const i = row * c.cols + col;
  if (now < 0 || now === i) return i;
  const oc = now % c.cols;
  const or = Math.floor(now / c.cols);
  const near =
    x > oc / c.cols - EDGE &&
    x < (oc + 1) / c.cols + EDGE &&
    1 - y > or / c.rows - EDGE &&
    1 - y < (or + 1) / c.rows + EDGE;
  return near ? now : i;
}

interface Touch {
  zone: number;
  /** Co brzmi: zmiana oznacza nową nutę, a nie ślizg. null = cisza. */
  voice: string | null;
  base: Program;
  follow?: boolean;
  /** Identyfikator nuty w silniku; kolejny po każdym przekroczeniu granicy. */
  id: string;
  kids: number[];
  fx: { k: ZoneFx; u: number } | null;
}

export class ZoneRouter extends Emitter<{ change: void; action: ZoneAction }> {
  config: ZoneConfig;
  /** Strefy, w których coś teraz jest: do podświetlenia. */
  readonly active = new Set<number>();
  private c: FluxoraCore;
  private store: KeyValueStorage;
  private touches = new Map<string, Touch>();
  private seq = 0;
  private cache = new WeakMap<Program, Map<string, Program>>();

  constructor(core: FluxoraCore, store: KeyValueStorage) {
    super();
    this.c = core;
    this.store = store;
    this.config = completeZones(store.get('zones', null));
  }
  set(o: Partial<ZoneConfig>) {
    this.release();
    this.config = completeZones({ ...this.config, ...o });
    this.store.set('zones', this.config);
    this.emit('change');
  }
  cell(i: number, z: Zone) {
    this.set({ cells: this.config.cells.map((c, n) => (n === i ? z : c)) });
  }
  /** Puszcza wszystko, co gra przez strefy. */
  release() {
    for (const [id, t] of this.touches)
      this.leave(t, { type: 'up', id, src: 'live', x: 0.5, y: 0.5, speed: 0, swirl: 0, press: 0 });
    this.touches.clear();
    this.light();
  }
  /** Gest na żywo. Bez stref trafia wprost do silnika. */
  input(ev: GestureEvent) {
    const on = this.config.on && (ev.ctl ? this.config.motion : this.config.touch);
    let t = this.touches.get(ev.id);
    if (!t && (!on || ev.type !== 'down')) return this.c.input(ev);
    if (!t) {
      t = {
        zone: -1,
        voice: null,
        base: ev.prog ?? this.c.settings.prog,
        follow: ev.follow,
        id: ev.id,
        kids: [],
        fx: null
      };
      this.touches.set(ev.id, t);
    }
    if (ev.type === 'up') {
      this.leave(t, ev);
      this.touches.delete(ev.id);
      return this.light();
    }
    const at = zoneAt(this.config, ev.x, ev.y, t.zone);
    const z = this.config.cells[at];
    if (at !== t.zone) {
      const voice = this.voiceOf(z);
      const same = t.zone >= 0 && voice !== null && voice === t.voice;
      if (!same) {
        this.leave(t, ev);
        // przycisk loopera działa tylko na wyraźne dotknięcie, nie na przejazd przez strefę
        if (z.kind === 'loop' && ev.type === 'down') this.emit('action', z.v as ZoneAction);
      }
      t.zone = at;
      if (voice !== null && !same) {
        t.voice = voice;
        if (ev.type !== 'down') t.id = ev.id + '~' + this.seq++;
        this.send(t, z, ev, 'down');
      } else if (same) this.send(t, z, ev, 'move');
      this.light();
    } else if (t.voice !== null) this.send(t, z, ev, 'move');
    if (z.kind === 'fx') {
      const row = Math.floor(at / this.config.cols);
      t.fx = { k: z.v as ZoneFx, u: clamp((ev.y - (1 - (row + 1) / this.config.rows)) * this.config.rows) };
      this.effects();
    } else if (t.fx) {
      t.fx = null;
      this.effects();
    }
  }
  private voiceOf(z: Zone): string | null {
    if (z.kind === 'loop') return null;
    return z.kind === 'inst' || z.kind === 'drum' || z.kind === 'chord' ? z.kind + z.v : '';
  }
  private leave(t: Touch, ev: GestureEvent) {
    if (t.voice !== null) this.send(t, this.config.cells[t.zone], ev, 'up');
    t.voice = null;
    t.kids = [];
    if (t.fx) {
      t.fx = null;
      this.effects();
    }
  }
  private send(t: Touch, z: Zone, ev: GestureEvent, type: GestureEvent['type']) {
    const prog = this.program(t.base, z);
    const mod: Mod = { ...ev.mod };
    if (z.kind === 'range') mod.pitch = (mod.pitch ?? 0) + 12 * Number(z.v);
    const e: GestureEvent = {
      ...ev,
      type,
      id: t.id,
      x: z.kind === 'drum' ? 0.5 : ev.x,
      ...(ev.mod || z.kind === 'range' ? { mod } : {})
    };
    const first = type === 'down' ? { prog, follow: t.follow && prog === t.base } : {};
    this.c.input({ ...e, ...first });
    if (z.kind !== 'chord') return;
    const m = this.c.mapping;
    if (type === 'down') t.kids = [...chordOf(z.v as ChordId, m.scale(prog).length)];
    const d = Math.round(clamp((ev.x - 0.05) / 0.9) * m.degrees(prog));
    for (const k of t.kids) {
      const pitch = (mod.pitch ?? 0) + m.semis(d + k, prog) - m.semis(d, prog);
      this.c.input({ ...e, ...first, id: t.id + 'c' + k, finger: (ev.finger ?? 0) + k, mod: { ...mod, pitch } });
    }
  }
  /** Brzmienie strefy. Ten sam obiekt, dopóki nic się nie zmieni: nagranie i pętla rozpoznają go po tożsamości. */
  private program(base: Program, z: Zone): Program {
    if (z.kind !== 'inst' && z.kind !== 'drum') return base;
    const key = z.kind === 'drum' ? 'i:' + z.v : z.v;
    let m = this.cache.get(base);
    if (!m) this.cache.set(base, (m = new Map()));
    let p = m.get(key);
    if (p) return p;
    const { lib, state } = this.c.settings;
    const id = key.slice(2);
    p = base;
    if (key.startsWith('i:') && lib.instrument(id)) {
      const l = lib.layer(id);
      const perf = base.perf && { ...base.perf, att: l.patch.s < 0.2 ? 0 : base.perf.att };
      p = { ...base, name: l.name, patch: l.patch, layers: [l], perf };
    } else if (key.startsWith('s:')) {
      const set = lib.load(id, state);
      if (set)
        p = { ...base, name: lib.name(id) ?? 'Zestaw', patch: set.layers[0].patch, layers: set.layers, perf: set.perf };
    }
    m.set(key, p);
    return p;
  }
  private effects() {
    const base = this.c.base.fx;
    const fx: Partial<Fx> = {};
    for (const { fx: f } of this.touches.values()) {
      if (!f) continue;
      if (f.k === 'lp') fx.lp = Math.max(200, base.lp * 2 ** ((f.u - 1) * 5));
      else
        fx[f.k] = Math.max(
          fx[f.k] ?? 0,
          base[f.k] + (Math.max(base[f.k], f.k === 'drive' ? 0.8 : 1) - base[f.k]) * f.u
        );
    }
    this.c.overlay('zones', fx, {});
  }
  private light() {
    this.active.clear();
    for (const t of this.touches.values()) if (t.zone >= 0) this.active.add(t.zone);
  }
}
export const zoneName = (z: Zone, inst: (key: string) => string) =>
  z.kind === 'none'
    ? ''
    : z.kind === 'inst'
      ? inst(z.v)
      : z.kind === 'drum'
        ? inst('i:' + z.v)
        : z.kind === 'range'
          ? (Number(z.v) > 0 ? '+' : '−') + Math.abs(Number(z.v)) + ' okt.'
          : z.kind === 'chord'
            ? (CHORDS[z.v as ChordId]?.[0] ?? '')
            : z.kind === 'fx'
              ? (ZONE_FX[z.v as ZoneFx] ?? '')
              : (ZONE_LOOP[z.v as ZoneAction] ?? '');
