import { clamp } from '../engine/util.ts';
import type { Orientation } from './fusion.ts';

// Kalibracja krok po kroku. Prowadzi przez spoczynek, pozycję gry, kierunek „w prawo” i zasięg ręki,
// a na końcu oddaje ustawienia. Nie zna ekranu ani dźwięku: dostaje próbki i pokazuje postęp.

export type CalStep = 'still' | 'neutral' | 'right' | 'range' | 'done';
export const CAL_STEPS: readonly CalStep[] = ['still', 'neutral', 'right', 'range', 'done'];
export interface CalResult {
  /** Kąt, do którego wygodnie sięga ręka. Brak = krok pominięty. */
  range?: number;
  /** Martwa strefa dopasowana do drżenia ręki. */
  dead?: number;
  /** Czy zmierzono błąd żyroskopu. */
  bias: boolean;
  /** Czy kontroler nauczył się kierunku „w prawo”. */
  right: boolean;
  /** Drżenie ręki w stopniach. */
  tremor?: number;
}

export class Calibrator {
  step: CalStep = 'still';
  /** Postęp bieżącego kroku, 0..1. */
  progress = 0;
  result: CalResult = { bias: false, right: false };
  onChange?: () => void;
  private o: Orientation;
  private held = 0;
  private spread = { n: 0, x: 0, y: 0, xx: 0, yy: 0 };
  private reach = { l: 0, r: 0, u: 0, d: 0 };
  /** Pomiar bieżącego kroku już trwa. */
  private began = false;
  /** Kontroler został podniesiony ze stołu. Bez tego środkiem byłoby jego położenie na blacie. */
  private lifted = false;

  constructor(o: Orientation) {
    this.o = o;
  }
  private enter(s: CalStep) {
    this.step = s;
    this.progress = 0;
    this.held = 0;
    this.began = this.lifted = false;
    this.spread = { n: 0, x: 0, y: 0, xx: 0, yy: 0 };
    this.reach = { l: 0, r: 0, u: 0, d: 0 };
    this.onChange?.();
  }
  /** Następny krok bez czekania na wynik bieżącego. */
  skip() {
    const i = CAL_STEPS.indexOf(this.step);
    if (this.step === 'range') this.finishRange();
    if (i < CAL_STEPS.length - 1) this.enter(CAL_STEPS[i + 1]);
  }
  /** Bieżący krok od początku. */
  again() {
    if (this.step === 'done') {
      this.result = { bias: false, right: false };
      this.enter('still');
    } else this.enter(this.step);
  }
  update(dt: number) {
    const o = this.o;
    const p = o.pose;
    if (this.step === 'still') {
      if (!this.began) {
        this.began = true;
        o.calibrate();
      } else if (!o.settling) {
        if (o.measured) {
          this.result.bias = true;
          this.enter('neutral');
        } else this.enter('still'); // ruszał się: mierzymy jeszcze raz
        return;
      }
      this.progress = p.spin < 8 ? Math.min(0.95, this.progress + dt / 0.5) : 0;
    } else if (this.step === 'neutral') {
      // ręka zawsze trochę drży, więc „nieruchomo” znaczy tu: bez wyraźnego ruchu
      if (p.spin > 35) this.lifted = true;
      if (p.spin < 22 && this.lifted) {
        this.held += dt;
        // pierwsze ułamki sekundy to jeszcze końcówka ruchu, nie drżenie
        if (!this.began && this.held > 0.35) {
          this.began = true;
          o.center();
        } else if (this.began) {
          const s = this.spread;
          s.n++;
          s.x += p.tiltX;
          s.y += p.tiltY;
          s.xx += p.tiltX ** 2;
          s.yy += p.tiltY ** 2;
        }
      } else {
        this.held = 0;
        this.began = false;
        this.spread = { n: 0, x: 0, y: 0, xx: 0, yy: 0 };
      }
      this.progress = clamp(this.held / 1.2);
      if (this.held < 1.2) return;
      const s = this.spread;
      const tremor = Math.sqrt(Math.max(0, s.xx / s.n - (s.x / s.n) ** 2 + s.yy / s.n - (s.y / s.n) ** 2));
      this.result.tremor = tremor;
      this.result.dead = clamp((tremor * 3) / 45, 0.02, 0.12);
      o.center();
      this.enter('right');
    } else if (this.step === 'right') {
      const far = Math.hypot(p.tiltX, p.tiltY) > 18 && p.spin < 60;
      this.held = far ? this.held + dt : 0;
      this.progress = clamp(this.held / 0.45);
      if (this.held < 0.45 || !o.learnRight()) return;
      this.result.right = true;
      this.enter('range');
    } else if (this.step === 'range') {
      const r = this.reach;
      r.r = Math.max(r.r, p.tiltX);
      r.l = Math.max(r.l, -p.tiltX);
      r.u = Math.max(r.u, p.tiltY);
      r.d = Math.max(r.d, -p.tiltY);
      this.progress = [r.l, r.r, r.u, r.d].reduce((a, v) => a + clamp(v / 22), 0) / 4;
      // cztery strony obejrzane i ręka znów przy środku: koniec
      if (this.progress > 0.999 && Math.hypot(p.tiltX, p.tiltY) < 10) {
        this.finishRange();
        this.enter('done');
      }
    }
  }
  private finishRange() {
    const r = this.reach;
    const all = [r.l, r.r, r.u, r.d].filter((v) => v > 15).sort((a, b) => a - b);
    // najkrótszy kierunek wyznacza zasięg: brzeg ekranu musi być osiągalny z każdej strony
    if (all.length >= 2) this.result.range = Math.round(clamp(all[0] * 0.95, 18, 70));
  }
}
