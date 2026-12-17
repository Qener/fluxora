import type { Ble, BleEvents, BleHandler, BleStatus } from './ble.ts';
import { encodeTriki, fromHex } from './driver.ts';
import { conj, mul, type Quat, upOf, type Vec } from './fusion.ts';

// Symulator kontrolera. Nadaje prawdziwe ramki TRIKI, pocięte na powiadomienia jak w Bluetooth, więc przechodzi
// tę samą drogę co urządzenie: parser, zegar, filtr, gesty. Potrafi też odtworzyć zapis surowych danych.

const RAD = Math.PI / 180;
const rot = (axis: 0 | 1 | 2, deg: number): Quat => {
  const q: Quat = [Math.cos((deg * RAD) / 2), 0, 0, 0];
  q[axis + 1] = Math.sin((deg * RAD) / 2);
  return q;
};
/** Ułożenie kontrolera: przechył w prawo (dodatni = prawa krawędź w dół), do przodu i obrót. */
export const poseQuat = (right: number, front: number, turn: number): Quat =>
  mul(mul(rot(2, turn), rot(1, right)), rot(0, -front));

export interface SimPose {
  right: number;
  front: number;
  turn: number;
  button: boolean;
  /** Dodatkowe przyspieszenie w g (uderzenie). */
  jolt?: number;
}
/** Odczyty czujnika dla przejścia między dwoma ułożeniami w czasie dt. */
export function reading(a: SimPose, b: SimPose, dt: number, bias: Vec = [0, 0, 0]) {
  const qa = poseQuat(a.right, a.front, a.turn);
  const qb = poseQuat(b.right, b.front, b.turn);
  let d = mul(conj(qa), qb);
  if (d[0] < 0) d = [-d[0], -d[1], -d[2], -d[3]];
  const s = Math.hypot(d[1], d[2], d[3]);
  const k = s > 1e-9 ? (2 * Math.atan2(s, d[0])) / s / dt / RAD : 0;
  const up = upOf(qb);
  const j = b.jolt ?? 0;
  return {
    gx: d[1] * k + bias[0],
    gy: d[2] * k + bias[1],
    gz: d[3] * k + bias[2],
    ax: up[0],
    ay: up[1],
    az: up[2] + j,
    button: b.button
  };
}

/** Spokojny taniec: dwa kontrolery krążą w przeciwne strony i co chwilę naciskają przycisk. */
function dance(i: number, t: number): SimPose {
  if (t < 1) return { right: 0, front: 0, turn: 0, button: false };
  const u = (t - 1) * (i ? 0.83 : 1);
  const ease = Math.min(1, u / 2);
  const beat = u % 4;
  const hit = u % 2 < 0.03 ? 2.4 : 0;
  return {
    right: 34 * ease * Math.sin(u * 1.1 * (i ? -1 : 1)),
    front: 24 * ease * Math.sin(u * 0.7 + i * 1.6),
    turn: 35 * ease * Math.sin(u * 0.45),
    button: beat > 0.4 && beat < 3.2,
    jolt: hit
  };
}

interface Pad {
  t0: number;
  n: number;
  last: SimPose;
  on: boolean;
  rest: number[];
  log?: { t: number; bytes: number[] }[];
}

export class Simulator implements Ble {
  private h: BleHandler = () => {};
  private pads = new Map<string, Pad>();
  private timer?: ReturnType<typeof setInterval>;
  private hz = 104;
  private logs = new Map<string, { t: number; bytes: number[] }[]>();
  private clock: () => number;
  /** Ruch symulowanego kontrolera; testy podstawiają własny. */
  motion: (index: number, t: number) => SimPose = dance;

  constructor(clock = () => performance.now() / 1000) {
    this.clock = clock;
  }
  listen(h: BleHandler) {
    this.h = h;
  }
  async status(): Promise<BleStatus> {
    return { supported: true, on: true, granted: true };
  }
  prepare() {
    return this.status();
  }
  async scan() {}
  async rssi() {}
  async connect(address: string) {
    this.pads.set(address, {
      t0: this.clock(),
      n: 0,
      last: { right: 0, front: 0, turn: 0, button: false },
      on: false,
      rest: [],
      log: this.logs.get(address)
    });
    this.timer ??= setInterval(() => this.pump(), 20);
    this.h('state', { address, state: 'ready', led: false });
  }
  async disconnect(address: string) {
    this.pads.delete(address);
    if (!this.pads.size) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }
  async write(address: string, _c: string, bytes: number[]) {
    const p = this.pads.get(address);
    if (!p || bytes[0] !== 0x20) return;
    p.on = bytes.length === 8;
    if (p.on) {
      this.hz = bytes[5] | (bytes[6] << 8);
      p.t0 = this.clock();
      p.n = 0;
    }
  }
  /** Wczytuje zapis TrikiScope albo z diagnostyki FLUXORY. Zwraca adres do połączenia. */
  load(text: string): string {
    const rows = text
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l) as { t?: number; data?: string; format?: string })
      .filter((r) => typeof r.t === 'number' && typeof r.data === 'string');
    if (rows.length < 10) throw Error('format');
    const t0 = rows[0].t!;
    const address = 'sim:zapis' + this.logs.size;
    this.logs.set(
      address,
      rows.map((r) => ({ t: r.t! - t0, bytes: fromHex(r.data!) }))
    );
    return address;
  }
  pump() {
    const now = this.clock();
    let i = 0;
    for (const [address, p] of this.pads) {
      const index = i++;
      if (!p.on) continue;
      const packets: BleEvents['data']['packets'][number][] = [];
      if (p.log) {
        const end = p.log[p.log.length - 1].t + 0.5;
        while (p.n < p.log.length && p.log[p.n].t <= now - p.t0)
          packets.push({ t: p.t0 + p.log[p.n].t, bytes: p.log[p.n++].bytes });
        if (now - p.t0 > end) {
          p.t0 = now;
          p.n = 0;
        }
      } else {
        const dt = 1 / this.hz;
        while (p.n * dt <= now - p.t0) {
          const next = this.motion(index, p.n * dt);
          p.rest.push(...encodeTriki(reading(p.last, next, dt, [0.8, -0.5, 0.3])));
          p.last = next;
          p.n++;
        }
        // jak przy najmniejszym MTU: 20 bajtów w powiadomieniu, więc ramki są rozcięte
        while (p.rest.length) packets.push({ t: now, bytes: p.rest.splice(0, 20) });
      }
      if (packets.length) this.h('data', { address, packets, delay: 0 });
    }
  }
}
