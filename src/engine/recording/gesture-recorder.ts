import type { Automation, GestureEvent, ModPack, NoteEvent, Program, Snapshot, Source, Track } from '../types.ts';
import { packMod } from '../mapping.ts';
import { makeTrack } from './model.ts';

// Gesture Recorder: współrzędne dotyku, czas, cechy gestu, parametry syntezatora i zmiany ustawień.
// Niezależny od dźwięku i obrazu: potrzebuje tylko zegara osi czasu podanego z zewnątrz.

const r4 = (v: number | undefined) => Math.round((v || 0) * 1e4) / 1e4;

interface Lane {
  src: Source;
  label?: string;
  ctl?: string;
  vol?: number;
  ev: NoteEvent[];
}
type Body = [
  x: number,
  y: number,
  speed: number,
  swirl: number,
  press: number,
  prog: number,
  finger?: number,
  mod?: ModPack
];
interface OpenNote {
  n: number;
  lane: Lane;
  t: number;
  key: string;
  body: Body;
}
export interface Take {
  dur: number;
  tracks: Track[];
  progs: Program[];
  automation: Automation[];
}

export class GestureRecorder {
  on = false;
  /** Długość okrążenia przy dogrywaniu w pętli, 0 = bez pętli. */
  end = 0;
  private clock: (t?: number) => number = () => 0;
  private lanes = new Map<string, Lane>();
  private progs: Program[] = [];
  private auto: Automation[] = [];
  private open = new Map<string, OpenNote>();
  private n = 0;

  start(clock: (t?: number) => number, progs: Program[] = []) {
    this.on = true;
    this.clock = clock;
    this.lanes = new Map();
    this.progs = [...progs];
    this.auto = [];
    this.open = new Map();
    this.n = 0;
    this.end = 0;
  }
  scene(v: Snapshot) {
    if (this.on) this.auto.push({ t: r4(this.clock()), k: 'scene', v });
  }
  param(p: string, v: unknown) {
    if (!this.on) return;
    const t = r4(this.clock());
    const l = this.auto[this.auto.length - 1];
    // suwak daje setki zmian na sekundę: scal te odległe o mniej niż 40 ms
    if (l && l.k === 'param' && l.p === p && t >= l.t && t - l.t < 0.04) l.v = v;
    else this.auto.push({ t, k: 'param', p, v });
  }
  capture(ev: GestureEvent) {
    if (!this.on || ev.src === 'play' || !ev.prog) return;
    const t = r4(Math.max(0, this.clock(ev.t)));
    const key = ev.lane || 'live';
    let lane = this.lanes.get(key);
    if (!lane) this.lanes.set(key, (lane = { src: ev.src, label: ev.label, ctl: ev.ctl, ev: [] }));
    lane.vol = ev.vol;
    let i = this.progs.indexOf(ev.prog);
    if (i < 0) i = this.progs.push(ev.prog) - 1;
    const body: Body = [r4(ev.x), r4(ev.y), r4(ev.speed), r4(ev.swirl), r4(ev.press), i];
    const mod = packMod(ev.mod);
    if (mod) body.push(ev.finger ?? 0, mod);
    else if (ev.finger) body.push(ev.finger);
    let o = this.open.get(ev.id);
    let type = ev.type;

    if (o && t < o.t - 0.5) {
      // pętla wróciła na początek w trakcie nuty: domknij ją i zacznij od nowa
      lane.ev.push([r4(this.end || o.t), 'u', o.n, ...o.body]);
      this.open.delete(ev.id);
      o = undefined;
      if (type === 'up') {
        const n = this.n++;
        lane.ev.push([0, 'd', n, ...body], [t, 'u', n, ...body]);
        return;
      }
      type = 'down';
    }
    const state = body.join();
    if (!o) {
      if (type === 'up') return;
      type = 'down'; // nuta mogła trwać już przed startem nagrania
      o = { n: this.n++, lane, t, key: state, body };
      this.open.set(ev.id, o);
    } else if (type === 'move' && state === o.key) return;
    o.t = t;
    o.key = state;
    o.body = body;
    lane.ev.push([t, type === 'down' ? 'd' : type === 'up' ? 'u' : 'm', o.n, ...body]);
    if (type === 'up') this.open.delete(ev.id);
  }
  stop(): Take {
    const dur = r4(this.clock());
    for (const o of this.open.values()) o.lane.ev.push([dur >= o.t ? dur : this.end || o.t, 'u', o.n, ...o.body]);
    this.on = false;
    const names: Record<Source, string> = { live: 'Partia', loop: 'Looper', auto: 'Auto', play: 'Sesja' };
    const count: Partial<Record<Source, number>> = {};
    const tracks = [...this.lanes.values()]
      .filter((l) => l.ev.length)
      .map((l) => {
        const n = l.label ? 0 : (count[l.src] = (count[l.src] || 0) + 1);
        const name = l.label ?? (l.src === 'auto' ? names.auto : `${names[l.src]} ${n}`);
        const track = makeTrack(
          name,
          l.ev.sort((a, b) => a[0] - b[0]),
          dur
        );
        if (l.ctl) track.ctl = l.ctl;
        if (l.vol !== undefined) track.gain = l.vol;
        return track;
      });
    return { dur, tracks, progs: this.progs, automation: this.auto };
  }
}
