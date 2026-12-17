import type { ImuSample } from './imu.ts';

// Orientacja kontrolera. Filtr Madgwicka łączy żyroskop (szybki, ale dryfuje) z akcelerometrem (zna kierunek „w górę”).
// Pozycji w przestrzeni celowo nie liczymy: podwójne całkowanie akcelerometru rozjeżdża się w kilka sekund.
//
// X i Y punktu pochodzą z kierunku „w górę” widzianego w układzie kontrolera. Nie zależą od Yaw, więc nie dryfują.
// Obrót (twist) pochodzi z samego żyroskopu, dlatego powoli wraca do zera.

export type Vec = [number, number, number];
export type Quat = [w: number, x: number, y: number, z: number];
const RAD = Math.PI / 180;
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
export const unit = (a: Vec): Vec => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
export const mul = (a: Quat, b: Quat): Quat => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]
];
export const conj = (q: Quat): Quat => [q[0], -q[1], -q[2], -q[3]];
/** Kierunek „w górę” w układzie kontrolera. */
export const upOf = ([w, x, y, z]: Quat): Vec => [
  2 * (x * z - w * y),
  2 * (w * x + y * z),
  w * w - x * x - y * y + z * z
];
/** Pitch, Roll, Yaw w stopniach. Tylko do podglądu: sterowanie korzysta z kwaternionu. */
export function euler([w, x, y, z]: Quat) {
  return {
    roll: Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)) / RAD,
    pitch: Math.asin(Math.max(-1, Math.min(1, 2 * (w * y - z * x)))) / RAD,
    yaw: Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)) / RAD
  };
}

export class Madgwick {
  q: Quat = [1, 0, 0, 0];
  beta = 0.12;

  /** Start od razu z dobrym pochyleniem, zamiast czekać, aż filtr do niego dojdzie. */
  seed(a: Vec) {
    const u = unit(a);
    const w = 1 + u[2];
    if (w < 1e-4) this.q = [0, 1, 0, 0];
    else {
      const n = Math.hypot(w, u[1], u[0]);
      this.q = [w / n, u[1] / n, -u[0] / n, 0];
    }
  }
  update(g: Vec, a: Vec, dt: number) {
    const [w, x, y, z] = this.q;
    const [gx, gy, gz] = g;
    const d: Quat = [
      0.5 * (-x * gx - y * gy - z * gz),
      0.5 * (w * gx + y * gz - z * gy),
      0.5 * (w * gy - x * gz + z * gx),
      0.5 * (w * gz + x * gy - y * gx)
    ];
    const n = Math.hypot(...a);
    // przy szarpnięciu akcelerometr nie pokazuje już pionu: im dalej od 1 g, tym mniej mu ufamy
    const trust = n > 0 ? Math.max(0, 1 - Math.abs(n - 1) / 0.45) : 0;
    if (trust > 0) {
      const [ax, ay, az] = [a[0] / n, a[1] / n, a[2] / n];
      const f = [2 * (x * z - w * y) - ax, 2 * (w * x + y * z) - ay, 2 * (0.5 - x * x - y * y) - az];
      const s: Quat = [
        -2 * y * f[0] + 2 * x * f[1],
        2 * z * f[0] + 2 * w * f[1] - 4 * x * f[2],
        -2 * w * f[0] + 2 * z * f[1] - 4 * y * f[2],
        2 * x * f[0] + 2 * y * f[1]
      ];
      const m = Math.hypot(...s);
      if (m > 1e-9) for (let i = 0; i < 4; i++) d[i] -= (this.beta * trust * s[i]) / m;
    }
    const q: Quat = [w + d[0] * dt, x + d[1] * dt, y + d[2] * dt, z + d[3] * dt];
    const k = Math.hypot(...q) || 1;
    this.q = [q[0] / k, q[1] / k, q[2] / k, q[3] / k];
  }
}

export interface Pose {
  /** Przechylenie względem pozycji neutralnej w stopniach: w prawo i do przodu dodatnie. */
  tiltX: number;
  tiltY: number;
  /** Obrót w stopniach, powoli wraca do zera. */
  twist: number;
  /** Prędkość kątowa w °/s i przyspieszenie w g. */
  spin: number;
  accel: number;
  /** Prędkość obrotu wokół osi pionowej pozycji neutralnej. */
  twistRate: number;
}

const STILL = 5; // °/s: poniżej tej prędkości kontroler uznajemy za nieruchomy
const TWIST_HOME = 5; // s: stała czasowa powrotu obrotu do zera

/** Fuzja, offset żyroskopu i pozycja neutralna jednego kontrolera. */
export class Orientation {
  readonly filter = new Madgwick();
  bias: Vec = [0, 0, 0];
  /** Kąt chwytu: kontroler jest okrągły, więc aplikacja musi wiedzieć, gdzie jest „prawo”. */
  grip = 0;
  /** Trwa pomiar spoczynku. */
  settling = true;
  /** Czy ostatnia kalibracja naprawdę zmierzyła offset (nie minął jej czas). */
  measured = false;
  pose: Pose = { tiltX: 0, tiltY: 0, twist: 0, spin: 0, accel: 1, twistRate: 0 };
  private up0: Vec = [0, 0, 1];
  private q0: Quat = [1, 0, 0, 0];
  private twist = 0;
  private last: number | null = null;
  private t0 = 0;
  private fresh = true;
  private rest = { n: 0, t: 0, g: [0, 0, 0] as Vec };

  /** Nowy strumień: filtr od zera i pomiar spoczynku. Znany offset zostaje jako punkt startu. */
  restart() {
    this.fresh = true;
    this.last = null;
    this.calibrate();
  }
  calibrate() {
    this.settling = true;
    this.t0 = -1;
    this.rest = { n: 0, t: 0, g: [0, 0, 0] };
  }
  /** Bieżąca pozycja staje się środkiem. Działa od razu, także w trakcie gry. */
  center() {
    this.up0 = unit(upOf(this.filter.q));
    this.q0 = this.filter.q;
    this.twist = 0;
  }
  /** Uczy się kierunku „w prawo” z bieżącego przechylenia. Zwraca false, gdy jest za małe. */
  learnRight(): boolean {
    const [a, b] = this.plane();
    if (Math.hypot(a, b) < 12) return false;
    this.grip = Math.atan2(b, a) / RAD;
    return true;
  }
  /** Obrót względem pozycji neutralnej. */
  get relative(): Quat {
    return mul(conj(this.q0), this.filter.q);
  }
  /** Przechylenie w płaszczyźnie kontrolera, bez uwzględnienia chwytu. */
  private plane(): [number, number] {
    const u = unit(upOf(this.filter.q));
    const n = this.up0;
    const e: Vec = Math.abs(n[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
    const k = dot(e, n);
    const e1 = unit([e[0] - k * n[0], e[1] - k * n[1], e[2] - k * n[2]]);
    const e2 = cross(n, e1);
    const c = dot(u, n);
    const p: [number, number] = [dot(u, e1), dot(u, e2)];
    const s = Math.hypot(p[0], p[1]);
    if (s < 1e-6) return [0, 0];
    const deg = Math.atan2(s, c) / RAD;
    // kierunek „w górę” ucieka w stronę przeciwną do przechylenia
    return [(-p[0] / s) * deg, (-p[1] / s) * deg];
  }
  update(s: ImuSample): Pose {
    let dt = this.last === null ? 0.01 : s.t - this.last;
    if (dt <= 0.001 || dt > 0.1) dt = 0.01;
    this.last = s.t;
    const a: Vec = [s.ax, s.ay, s.az];
    const raw: Vec = [s.gx, s.gy, s.gz];
    const g: Vec = [raw[0] - this.bias[0], raw[1] - this.bias[1], raw[2] - this.bias[2]];
    const accel = Math.hypot(...a);
    if (this.fresh && accel > 0.3) {
      this.filter.seed(a);
      this.center();
      this.fresh = false;
    }
    this.filter.update([g[0] * RAD, g[1] * RAD, g[2] * RAD], a, dt);
    this.settle(s.t, raw, g, accel, dt);

    const spin = Math.hypot(...g);
    const rate = dot(g, this.up0);
    if (Math.abs(rate) > 4) this.twist += rate * dt;
    this.twist *= Math.exp(-dt / TWIST_HOME);
    const [px, py] = this.plane();
    const c = Math.cos(this.grip * RAD);
    const z = Math.sin(this.grip * RAD);
    this.pose = {
      tiltX: px * c + py * z,
      tiltY: -px * z + py * c,
      twist: this.twist,
      spin,
      accel,
      twistRate: rate
    };
    return this.pose;
  }
  /** Spoczynek: przy kalibracji 0,35 s ustala offset i środek, a w trakcie gry delikatnie poprawia sam offset. */
  private settle(t: number, raw: Vec, g: Vec, accel: number, dt: number) {
    const r = this.rest;
    const speed = Math.hypot(...(this.settling ? raw : g));
    if (speed < STILL && accel > 0.85 && accel < 1.15) {
      r.n++;
      r.t += dt;
      for (let i = 0; i < 3; i++) r.g[i] += raw[i];
    } else this.rest = { n: 0, t: 0, g: [0, 0, 0] };
    if (this.settling) {
      if (this.t0 < 0) this.t0 = t;
      const ok = r.t >= 0.35 && t - this.t0 >= 0.4;
      if (!ok && t - this.t0 < 2.5) return;
      if (ok) this.bias = [r.g[0] / r.n, r.g[1] / r.n, r.g[2] / r.n];
      this.measured = ok;
      this.settling = false;
      this.center();
      this.rest = { n: 0, t: 0, g: [0, 0, 0] };
    } else if (r.t >= 1.5) {
      for (let i = 0; i < 3; i++) this.bias[i] += (r.g[i] / r.n - this.bias[i]) * 0.25;
      this.rest = { n: 0, t: 0, g: [0, 0, 0] };
    }
  }
}
