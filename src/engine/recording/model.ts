import type {
  Automation,
  Clip,
  EventKind,
  GestureEvent,
  Mod,
  NoteEvent,
  Perf,
  Program,
  Scene,
  Session,
  Snapshot,
  Track
} from '../types.ts';

import { unpackMod } from '../mapping.ts';
import { perfOf } from '../sound.ts';

// Model sesji: nieniszczący projekt wielościeżkowy. Bez DOM i audio.
// Wykonanie (gesty) jest oddzielone od instrumentu, dlatego brzmienie można zmienić po nagraniu.
// Edytor osi czasu będzie zmieniał start, offset i dur klipu bez ruszania zdarzeń w ev.

export const uid = (prefix: string) =>
  prefix + Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36);

export const makeTrack = (name: string, ev: NoteEvent[], dur: number): Track => ({
  id: uid('t'),
  name,
  kind: 'gesture',
  instrument: null,
  gain: 1,
  mute: false,
  solo: false,
  clips: [{ id: uid('c'), start: 0, offset: 0, dur, ev }]
});

export const makeSession = (o: Partial<Session>): Session => ({
  v: 2,
  id: uid('s'),
  name: 'Sesja',
  created: Date.now(),
  dur: 0,
  bpm: 104,
  beat0: 0,
  meter: 4,
  progs: [],
  automation: [],
  master: null,
  tracks: [],
  edited: false,
  ...o
});

export const audible = (s: Session, t: Track) => !t.mute && (t.solo || !s.tracks.some((x) => x.solo));

const resolved = new WeakMap<object, Map<Program, Program>>();
/** Nuta gra nagranym brzmieniem albo instrumentem ścieżki. Skala zawsze zostaje z nagrania. */
export function progFor(s: Session, t: Track, i: number): Program {
  const p = s.progs[i];
  const ins = t.instrument;
  if (!ins) return p;
  let cache = resolved.get(ins);
  if (!cache) resolved.set(ins, (cache = new Map()));
  let r = cache.get(p);
  if (!r)
    cache.set(
      p,
      (r = {
        name: ins.name,
        patch: ins.patch,
        layers: ins.layers,
        perf: ins.perf ?? perfOf(p),
        pal: ins.pal ?? p.pal,
        tonal: p.tonal
      })
    );
  return r;
}

export interface TimelineNote {
  t: number;
  tr: Track;
  k: EventKind;
  e: NoteEvent;
  id: string;
  a?: undefined;
}
export interface TimelineChange {
  t: number;
  a: Automation;
}
export type TimelineItem = TimelineNote | TimelineChange;

/** Jedna posortowana kolejka zdarzeń dla odtwarzacza i renderu. */
export function timeline(s: Session): TimelineItem[] {
  const q: TimelineItem[] = s.automation.map((a) => ({ t: a.t, a }));
  for (const tr of s.tracks)
    tr.clips.forEach((c: Clip, n) => {
      const open = new Set<number>();
      const last = new Map<number, NoteEvent>();
      const id = (note: number) => `${tr.id}${n}.${note}`;
      for (const e of c.ev) {
        const t = e[0] - c.offset;
        if (t < 0 || t > c.dur + 0.001) continue;
        let k = e[1];
        if (k === 'd') open.add(e[2]);
        else if (!open.has(e[2])) {
          if (k === 'u') continue;
          k = 'd'; // klip zaczyna się w środku nuty
          open.add(e[2]);
        }
        if (k === 'u') open.delete(e[2]);
        last.set(e[2], e);
        q.push({ t: c.start + t, tr, k, e, id: id(e[2]) });
      }
      for (const i of open) q.push({ t: c.start + c.dur, tr, k: 'u', e: last.get(i)!, id: id(i) }); // albo kończy się w jej środku
    });
  return q
    .map((x, i) => ({ x, i }))
    .sort((a, b) => a.x.t - b.x.t || (b.x.a ? 1 : 0) - (a.x.a ? 1 : 0) || a.i - b.i)
    .map(({ x }) => x);
}

/** Automatyka krok po kroku, z uwzględnieniem podmienionych efektów sesji. */
export function sceneAt(s: Session, scene: Scene | null, a: Automation): Scene {
  let n = { ...scene } as Scene;
  if (a.k === 'scene') n = { fx: { ...a.v.fx }, vis: { ...a.v.vis }, bpm: a.v.bpm };
  else {
    const [group, key] = a.p.split('.');
    if (group === 'bpm') n.bpm = a.v as number;
    else if ((group === 'fx' || group === 'vis') && n[group] && key)
      Object.assign(n, { [group]: { ...n[group], [key]: a.v } });
  }
  if (s.master) {
    if (s.master.fx) n.fx = s.master.fx;
    if (s.master.vis) n.vis = s.master.vis;
  }
  return n;
}

const TYPE = { d: 'down', m: 'move', u: 'up' } as const;
/** Panorama ścieżki dokłada się do tej z gestu. */
const panned = (m: Mod | undefined, pan?: number) => (pan ? { ...m, pan: (m?.pan ?? 0) + pan } : m);
export const toEvent = (x: TimelineNote, s: Session): GestureEvent & { prog: Program } => ({
  type: TYPE[x.k],
  id: x.id,
  src: 'play',
  lane: x.tr.id,
  prog: progFor(s, x.tr, x.e[8]),
  x: x.e[3],
  y: x.e[4],
  speed: x.e[5],
  swirl: x.e[6],
  press: x.e[7],
  finger: x.e[9] ?? 0,
  mod: panned(unpackMod(x.e[10]), x.tr.pan)
});

/** Pełne ćwierćnuty, a przy pulsach pełne takty: siatka rytmiczna nie przeskakuje na końcu pętli. */
export function loopLength(s: Session) {
  const beat = 60 / s.bpm;
  const gated =
    s.progs.some((p) => perfOf(p).gate) ||
    s.tracks.some((t) => t.instrument && (t.instrument.perf ?? (t.instrument.patch as Partial<Perf>)).gate);
  const n = gated ? s.meter : 1;
  return Math.max(1, Math.ceil(s.dur / beat / n - 0.04)) * n * beat;
}

interface SessionV1 {
  id: string;
  name: string;
  date: number;
  dur: number;
  progs: Omit<Program, 'name'>[];
  snaps: Snapshot[];
  ev: [number, string, ...unknown[]][];
}
/** Sesje z prototypu 0.1. */
export function migrateV1(r: SessionV1): Session {
  const groups: Record<string, NoteEvent[]> = { g: [], L: [], A: [] };
  const ids = new Map<unknown, number>();
  for (const e of r.ev) {
    if (e[1] === 's') continue;
    const note = String(e[2]);
    const key = note[0] === 'L' || note[0] === 'A' ? note[0] : 'g';
    if (!ids.has(note)) ids.set(note, ids.size);
    groups[key].push([e[0], e[1], ids.get(note), ...e.slice(3, 9)] as NoteEvent);
  }
  const names: [string, string][] = [
    ['g', 'Partia 1'],
    ['L', 'Looper'],
    ['A', 'Auto']
  ];
  return makeSession({
    id: r.id,
    name: r.name,
    created: r.date,
    dur: r.dur,
    bpm: r.snaps[0]?.bpm || 104,
    progs: r.progs.map((p) => ({ name: 'Nagrane brzmienie', ...p })),
    automation: r.ev.filter((e) => e[1] === 's').map((e) => ({ t: e[0], k: 'scene', v: r.snaps[e[2] as number] })),
    tracks: names.filter(([k]) => groups[k].length).map(([k, n]) => makeTrack(n, groups[k], r.dur))
  });
}

/** Sprawdza plik sesji z zewnątrz (także z wersji przeglądarkowej). */
export function validate(input: unknown): Session {
  const o = input as Session;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const fail = () => {
    throw Error('format');
  };
  if (!o || o.v !== 2 || !num(o.dur) || !num(o.bpm)) fail();
  if (!Array.isArray(o.tracks) || !Array.isArray(o.progs) || !Array.isArray(o.automation)) fail();
  for (const p of o.progs) if (!p?.patch || !p.tonal || !Array.isArray(p.pal)) fail();
  for (const t of o.tracks)
    for (const c of t.clips)
      for (const e of c.ev)
        if (!num(e[0]) || !num(e[3]) || !num(e[4]) || !o.progs[e[8]] || !['d', 'm', 'u'].includes(e[1])) fail();
  return o;
}
