import type { Pose } from './fusion.ts';

// Rozpoznawanie gestów z przebiegu ruchu. Progi w °/s i g zaczynają od wartości sprawdzonych w TrikiScope
// i są regulowane: hit = czułość uderzenia, reszta ma stałe warunki odporne na zwykłe przechylanie.

export type GestureId = 'shake' | 'jolt' | 'spinL' | 'spinR' | 'double' | 'triple';
export interface Detected {
  id: GestureId | 'hit';
  /** Siła 0–1. */
  force: number;
}

const SHAKE_DPS = 260;
const SPIN_DPS = 400;
/** Szybkie kliknięcia: odstęp między naciśnięciami i najdłuższe trzymanie, w sekundach. Dłuższe to już granie. */
const CLICK_GAP = 0.42;
const CLICK_HOLD = 0.28;
/** Seria z dłuższą nutą: nie jest skrótem, niezależnie od liczby kliknięć. */
const LONG = 99;

export class GestureDetector {
  /** Próg uderzenia w g ponad spoczynek. */
  threshold = 1.2;
  /** Minimalny odstęp uderzeń w sekundach. */
  gap = 0.11;
  private turns: number[] = [];
  private sign = 0;
  private strong = -9;
  private armed = true;
  private hitAt = -9;
  private joltAt = -9;
  private shakeAt = -9;
  private spinAt = -9;
  private spun = 0;
  private press = -9;
  private clicks = 0;
  private down = false;
  /** Gdy potrójne kliknięcie coś robi, podwójne czeka, aż wiadomo, że trzeciego nie będzie. */
  triple = false;

  reset() {
    this.turns = [];
    this.sign = 0;
    this.armed = true;
    this.spun = 0;
    this.down = false;
    this.press = -9;
    this.clicks = 0;
  }
  /** lead = prędkość osi, która najlepiej pokazuje zmianę kierunku (dominująca oś żyroskopu ze znakiem). */
  update(t: number, dt: number, p: Pose, lead: number, button: boolean): Detected[] {
    const out: Detected[] = [];
    const jerk = Math.abs(p.accel - 1);

    // uderzenie: próg, zapas na ponowne uzbrojenie i przerwa, żeby jeden ruch nie zagrał dwa razy
    if (this.armed && jerk > this.threshold && t - this.hitAt > this.gap) {
      this.armed = false;
      this.hitAt = t;
      out.push({ id: 'hit', force: Math.min(1, 0.35 + (jerk - this.threshold) / 3) });
    } else if (!this.armed && jerk < this.threshold * 0.55) this.armed = true;

    // potrząśnięcie: co najmniej cztery szybkie zmiany kierunku w 0,8 s
    const s = Math.abs(lead) > SHAKE_DPS ? Math.sign(lead) : 0;
    if (s && s !== this.sign) {
      if (this.sign) this.turns.push(t);
      this.sign = s;
    }
    if (s) this.strong = t;
    else if (t - this.strong > 0.3) this.sign = 0;
    while (this.turns.length && t - this.turns[0] > 0.8) this.turns.shift();
    if (this.turns.length >= 4 && t - this.shakeAt > 0.9) {
      this.shakeAt = t;
      this.turns = [];
      out.push({ id: 'shake', force: Math.min(1, p.spin / 1200) });
    }
    // gwałtowny ruch: jedno mocne szarpnięcie poza potrząsaniem
    if (jerk > Math.max(1.5, this.threshold) && t - this.joltAt > 0.3 && t - this.shakeAt > 0.5 && !this.turns.length) {
      this.joltAt = t;
      out.push({ id: 'jolt', force: Math.min(1, jerk / 4) });
    }
    // obrót: szybki i w jedną stronę o co najmniej 150 stopni
    if (
      Math.abs(p.twistRate) > SPIN_DPS * 0.5 &&
      Math.sign(p.twistRate) === (Math.sign(this.spun) || Math.sign(p.twistRate))
    )
      this.spun += p.twistRate * dt;
    else this.spun = 0;
    if (Math.abs(this.spun) > 150 && t - this.spinAt > 0.7) {
      this.spinAt = t;
      out.push({ id: this.spun > 0 ? 'spinL' : 'spinR', force: Math.min(1, p.spin / 1500) });
      this.spun = 0;
    }
    // serię kliknięć oceniamy po jej końcu: równo trzy to skrót, a cztery i więcej to szybkie granie
    if (button && !this.down) {
      this.clicks = this.clicks && t - this.press < CLICK_GAP ? this.clicks + 1 : 1;
      this.press = t;
      if (this.clicks === 2 && !this.triple) out.push({ id: 'double', force: 1 });
    } else if (button) {
      if (t - this.press > CLICK_HOLD) this.clicks = LONG;
    } else if (this.clicks && t - this.press >= CLICK_GAP) {
      if (this.clicks === 3) out.push({ id: 'triple', force: 1 });
      else if (this.clicks === 2 && this.triple) out.push({ id: 'double', force: 1 });
      this.clicks = 0;
    }
    this.down = button;
    return out;
  }
}
