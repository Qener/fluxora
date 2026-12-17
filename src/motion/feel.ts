import { clamp } from '../engine/util.ts';

// Adaptive Motion: zamienia przechylenie w położenie punktu. Czysta matematyka, osobna dla każdego kontrolera.
// Wolny ruch jest dokładny, szybki ma większy zasięg, a położenie w spoczynku zależy tylko od przechylenia,
// więc punkt nie ucieka i zawsze wraca na środek.

export interface FeelConfig {
  /** Nazwany profil albo własne wartości. */
  feel: FeelId;
  range: number;
  sens: number;
  dead: number;
  smooth: number;
  /** Krzywa reakcji: 0 = równo, 1 = bardzo dokładnie przy środku. */
  curve: number;
  /** O ile dalej sięga szybki ruch, 0..1. */
  accel: number;
  /** Najszybszy ruch punktu w szerokościach ekranu na sekundę; 0 = bez ograniczenia. */
  limit: number;
  /** Wyprzedzenie ruchu w milisekundach; 0 = wyłączone. */
  predict: number;
}
export type FeelId = 'precision' | 'balanced' | 'dynamic' | 'expressive' | 'custom';
type Values = Omit<FeelConfig, 'feel'>;
export const FEELS: Record<Exclude<FeelId, 'custom'>, { name: string; d: string; v: Values }> = {
  precision: {
    name: 'Precyzyjny',
    d: 'Spokojny i dokładny. Do melodii i trafiania w nuty.',
    v: { range: 55, sens: 0.85, dead: 0.04, smooth: 0.5, curve: 0.5, accel: 0, limit: 2.5, predict: 0 }
  },
  balanced: {
    name: 'Zrównoważony',
    d: 'Dokładny przy małym ruchu, szybki przy dużym. Dobry na początek.',
    v: { range: 45, sens: 1, dead: 0.05, smooth: 0.35, curve: 0.2, accel: 0.25, limit: 6, predict: 0 }
  },
  dynamic: {
    name: 'Dynamiczny',
    d: 'Mały ruch ręki, duży ruch punktu. Do szybkiej gry i efektów.',
    v: { range: 38, sens: 1.25, dead: 0.06, smooth: 0.18, curve: 0.05, accel: 0.6, limit: 0, predict: 0 }
  },
  expressive: {
    name: 'Ekspresyjny',
    d: 'Płynny, reaguje na najmniejsze drgnienie. Do padów i theremina.',
    v: { range: 50, sens: 1, dead: 0.02, smooth: 0.45, curve: 0.35, accel: 0.4, limit: 5, predict: 0 }
  }
};
/** Ustawienia z wersji 0.10: ruch liczony dokładnie tak, jak wtedy. */
export const PLAIN: Values = {
  range: 45,
  sens: 1,
  dead: 0.05,
  smooth: 0.35,
  curve: 0,
  accel: 0,
  limit: 0,
  predict: 0
};

/** Wartość osi po czułości, martwej strefie i ograniczeniu, w zakresie -1..1. */
export function shape(v: number, dead: number) {
  const a = Math.abs(v);
  return a <= dead ? 0 : Math.sign(v) * Math.min(1, (a - dead) / (1 - dead));
}
/** Krzywa reakcji. Końce zostają na miejscu: pełne przechylenie zawsze dochodzi do brzegu. */
export const ease = (v: number, curve: number) => v * (1 - curve + curve * Math.abs(v) ** 1.4);

/** Największe wyprzedzenie: dalej punkt przeskakiwałby cel przy każdym zatrzymaniu ręki. */
const MAX_LEAD = 0.07;

/** Jedna oś punktu. */
export class AxisFilter {
  /** Wartość po wygładzeniu i ograniczeniach. */
  value = 0;
  private base = 0;
  private boost = 0;
  private velocity = 0;

  reset() {
    this.value = this.base = this.boost = this.velocity = 0;
  }
  /** `target` w zakresie -1..1, `spin` w °/s. */
  update(target: number, spin: number, dt: number, c: Pick<FeelConfig, 'smooth' | 'accel' | 'limit'>) {
    const step = target - this.base;
    this.base = target;
    if (c.accel > 0) {
      // dodatkowy zasięg rośnie z szybkością, maleje tylko w ruchu, a na środku zawsze znika
      const fast = clamp((spin - 60) / 340);
      const room = Math.abs(target) * 0.5 * c.accel;
      this.boost = clamp((this.boost + step * fast * c.accel) * Math.exp(-Math.abs(step) * 1.5), -room, room);
    } else this.boost = 0;
    const goal = clamp(target + this.boost, -1, 1);
    // wygładzanie maleje z prędkością: drżenie znika, a szybki ruch nie ma opóźnienia
    let d = (goal - this.value) * (1 - Math.exp(-dt / Math.max(0.0005, (c.smooth * 0.16) / (1 + spin / 90))));
    if (c.limit > 0) d = clamp(d, -c.limit * 2 * dt, c.limit * 2 * dt);
    this.value += d;
    this.velocity += (d / dt - this.velocity) * (1 - Math.exp(-dt / 0.03));
    return this.value;
  }
  /** Przewidywane położenie za `ms` milisekund. */
  ahead(ms: number) {
    return ms > 0 ? clamp(this.value + clamp((this.velocity * ms) / 1000, -MAX_LEAD, MAX_LEAD), -1, 1) : this.value;
  }
}
