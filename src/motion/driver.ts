import { axes, type FrameSpec, type ImuSample } from './imu.ts';

// Sterownik opisuje jeden rodzaj kontrolera: jak go rozpoznać, włączyć i odczytać.
// Silnik ruchu widzi tylko próbki, więc nowe urządzenie (ESP32, inny kontroler BLE) to nowy wpis w DRIVERS.

export interface Driver {
  id: string;
  name: string;
  /** Rozpoznanie po nazwie rozgłaszanej w Bluetooth. */
  match(name: string): boolean;
  service: string;
  notify: string;
  write: string;
  led?: string;
  battery?: string;
  rates: readonly { hz: number; verified: boolean }[];
  defaultRate: number;
  start(hz: number): number[];
  stop: number[];
  frame: FrameSpec;
  /** Ile pierwszych próbek po starcie pominąć (szum po wybudzeniu czujnika). */
  discard: number;
  decode(frame: ArrayLike<number>, t: number): ImuSample;
}

const nus = (n: number) => `6e40000${n}-b5a3-f393-e0a9-e50e24dcca9e`;
const u16 = (v: number) => [v & 255, v >> 8];
const GYRO = 1000 / 70; // LSM6DSL, zakres ±2000 °/s: 70 m°/s na jednostkę
const ACCEL = 32768 / 16; // zakres ±16 g

/** Protokół TRIKI według TrikiScope 1.1.0 (MIT). Oprogramowanie kontrolera pozostaje bez zmian. */
export const TRIKI: Driver = {
  id: 'triki',
  name: 'TRIKI',
  match: (n) => /triki/i.test(n),
  service: nus(1),
  write: nus(2),
  notify: nus(3),
  led: nus(4),
  battery: '00002a19-0000-1000-8000-00805f9b34fb',
  rates: [
    { hz: 52, verified: true },
    { hz: 104, verified: true },
    { hz: 208, verified: false }
  ],
  defaultRate: 104,
  start: (hz) => [0x20, ...u16(16), ...u16(2000), ...u16(hz), 0x03],
  stop: [0x20, 0, 0, 0, 0, 0, 0],
  frame: { length: 14, head: 0x22, status: [0, 1], accelAt: 8, accelLsb: ACCEL },
  discard: 20,
  decode(f, t) {
    const [gx, gy, gz, ax, ay, az] = axes(f);
    return {
      t,
      gx: gx / GYRO,
      gy: gy / GYRO,
      gz: gz / GYRO,
      ax: ax / ACCEL,
      ay: ay / ACCEL,
      az: az / ACCEL,
      button: (f[1] & 1) === 1
    };
  }
};
/** Odwrotność decode(): symulator i testy budują z niej prawdziwe ramki. */
export function encodeTriki(s: Omit<ImuSample, 't'>): number[] {
  const n = [s.gx * GYRO, s.gy * GYRO, s.gz * GYRO, s.ax * ACCEL, s.ay * ACCEL, s.az * ACCEL];
  const b = [0x22, s.button ? 1 : 0];
  for (const v of n) {
    const c = Math.max(-32768, Math.min(32767, Math.round(v))) & 0xffff;
    b.push(c & 255, c >> 8);
  }
  return b;
}

export const DRIVERS: readonly Driver[] = [TRIKI];
export const driverFor = (name: string) => DRIVERS.find((d) => d.match(name));
export const driverById = (id: string) => DRIVERS.find((d) => d.id === id) ?? TRIKI;
export const toHex = (b: ArrayLike<number>) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export const fromHex = (h: string) => (h.match(/../g) ?? []).map((x) => parseInt(x, 16));
