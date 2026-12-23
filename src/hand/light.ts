import { clamp } from '../engine/util.ts';

// Jasność obrazu dla modelu. Telefon leży i patrzy w sufit, więc typowy kłopot to ciemna dłoń na tle lampy:
// średnia całej klatki wygląda wtedy dobrze, a dłoni nie widać. Dlatego liczy się jasność samej dłoni.

const GOAL = 118;
const STEP = 6;

export class Exposure {
  gain = 1;
  /** Jasność dłoni albo całej klatki po ostatnim pomiarze, 0–255. */
  level = GOAL;
  private missed = 0;

  /** Wynik klatki: jasność przed rozjaśnieniem i czy model znalazł dłoń. */
  update(level: number, found: boolean) {
    this.level = level;
    const fit = clamp(GOAL / Math.max(12, level), 1, 3);
    if (found) {
      this.missed = 0;
      this.gain += (fit - this.gain) * 0.15;
    } else if (++this.missed >= STEP) {
      // Bez dłoni nie wiadomo, co jest na obrazie, więc próby idą po kolei: bez zmian, według klatki, jeszcze jaśniej.
      // Próba bez zmian jest konieczna: dobrze oświetlona dłoń na ciemnym tle po rozjaśnieniu znika modelowi.
      const tries = [1, fit, Math.max(1.6, Math.min(4.5, fit * 1.7))];
      this.gain = tries[Math.floor(this.missed / STEP) % tries.length];
    }
    if (this.gain < 1.08) this.gain = 1;
    return this.gain;
  }
  get dark() {
    return this.level < 38;
  }
}
