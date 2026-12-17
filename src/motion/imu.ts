// Strumień bajtów z Bluetooth -> próbki ruchu. Bez DOM i bez Androida, więc w całości testowalne.
// Parser, zegar próbek i liczniki przeniesiono z projektu TrikiScope (MIT, Mateusz „Maku” Mączewski).
// Pełny tekst licencji: docs/LICENCJE.md.

/** Jedna próbka: żyroskop w °/s, akcelerometr w g, czas w sekundach. */
export interface ImuSample {
  t: number;
  gx: number;
  gy: number;
  gz: number;
  ax: number;
  ay: number;
  az: number;
  button: boolean;
}

/** Opis ramki: stała długość, nagłówek i dozwolone wartości bajtu stanu. */
export interface FrameSpec {
  length: number;
  head: number;
  status: readonly number[];
  /** Położenie trzech osi akcelerometru i liczba jednostek na 1 g: rozstrzyga niejednoznaczne granice. */
  accelAt: number;
  accelLsb: number;
}

const CONFIRM = 3;
const i16 = (b: ArrayLike<number>, i: number) => ((b[i] | (b[i + 1] << 8)) << 16) >> 16;

/**
 * Składa ramki z powiadomień o dowolnym podziale. Nagłówek nie jest unikalny (te same bajty mogą wystąpić w danych),
 * więc po utracie synchronizacji granica musi się potwierdzić trzema nagłówkami w równych odstępach.
 */
export class FrameParser {
  dropped = 0;
  resyncs = 0;
  private buf: number[] = [];
  private synced = true;
  private spec: FrameSpec;

  constructor(spec: FrameSpec) {
    this.spec = spec;
  }
  reset() {
    this.buf = [];
    this.synced = true;
  }
  push(data: ArrayLike<number>): number[][] {
    for (let i = 0; i < data.length; i++) this.buf.push(data[i]);
    const out: number[][] = [];
    const n = this.spec.length;
    for (;;) {
      if (this.synced) {
        if (this.buf.length < 2) break;
        if (!this.header(0)) {
          this.synced = false;
          this.resyncs++;
          continue;
        }
      } else if (!this.resync()) break;
      if (this.buf.length < n) break;
      out.push(this.buf.splice(0, n));
    }
    return out;
  }
  private header(i: number) {
    return i + 1 < this.buf.length && this.buf[i] === this.spec.head && this.spec.status.includes(this.buf[i + 1]);
  }
  private drop(n: number) {
    this.dropped += n;
    this.buf.splice(0, n);
  }
  private resync(): boolean {
    const n = this.spec.length;
    const span = n * (CONFIRM - 1) + 2;
    for (;;) {
      let first = 0;
      while (first < this.buf.length && !this.header(first)) first++;
      if (first >= this.buf.length) {
        // ostatni bajt może być połową nagłówka rozciętego między powiadomienia
        const keep = this.buf.length && this.buf[this.buf.length - 1] === this.spec.head ? 1 : 0;
        this.drop(this.buf.length - keep);
        return false;
      }
      this.drop(first);
      let best = -1;
      let score = Infinity;
      for (let o = 0; o < n; o++) {
        if (o + 1 >= this.buf.length) return false;
        if (!this.header(o)) continue;
        if (o + span > this.buf.length) return false;
        if (!this.header(o + n) || !this.header(o + 2 * n)) continue;
        const a = o + this.spec.accelAt;
        const g = Math.hypot(i16(this.buf, a), i16(this.buf, a + 2), i16(this.buf, a + 4)) / this.spec.accelLsb;
        if (Math.abs(g - 1) < score) {
          best = o;
          score = Math.abs(g - 1);
        }
      }
      if (best < 0) {
        this.drop(1);
        continue;
      }
      this.drop(best);
      this.synced = true;
      return true;
    }
  }
}

/** Sześć liczb int16 (little-endian) od podanego miejsca. */
export const axes = (f: ArrayLike<number>, at = 2) => [0, 2, 4, 6, 8, 10].map((o) => i16(f, at + o));

/**
 * Próbki przychodzą paczkami, więc czas przyjścia nie mówi, kiedy je zmierzono. Zegar rozkłada je równo
 * według zmierzonej częstotliwości i powoli dociąga do czasu przyjścia. Po przerwie zaczyna od nowa.
 */
export class SampleClock {
  period: number;
  private nominal: number;
  private seen: [number, number][] = [];
  private count = 0;
  private last: number | null = null;

  constructor(hz: number) {
    this.nominal = this.period = 1 / hz;
  }
  stamp(at: number, n: number): number[] {
    if (n <= 0) return [];
    if (this.last !== null && Math.abs(at - (this.last + this.period)) > 0.25) {
      this.seen = [];
      this.last = null;
    }
    this.measure(at, n);
    const out: number[] = [];
    for (let i = 0; i < n; i++) {
      let t: number;
      if (this.last === null) t = at - (n - 1 - i) * this.period;
      else {
        t = this.last + this.period;
        t += 0.01 * (at - t);
      }
      out.push((this.last = t));
    }
    return out;
  }
  private measure(at: number, n: number) {
    this.count += n;
    this.seen.push([at, this.count]);
    while (this.seen.length > 2 && at - this.seen[1][0] >= 3) this.seen.shift();
    const [t0, c0] = this.seen[0];
    if (at - t0 >= 1 && this.count > c0) {
      const p = (at - t0) / (this.count - c0);
      this.period = Math.min(Math.max(p, this.nominal / 4), this.nominal * 4);
    }
  }
}

/** Liczniki transmisji do diagnostyki. Częstotliwości liczone w oknie dwóch sekund. */
export class StreamStats {
  packets = 0;
  samples = 0;
  gaps = 0;
  worstGap = 0;
  /** Czas od odebrania w Androidzie do obróbki w aplikacji, w ms. */
  delay = 0;
  private log: [number, number][] = [];
  private last: number | null = null;

  add(at: number, n: number, delay?: number) {
    if (this.last !== null) {
      const g = (at - this.last) * 1000;
      if (g > this.worstGap) this.worstGap = g;
      if (g > 150) this.gaps++;
    }
    this.last = at;
    this.packets++;
    this.samples += n;
    if (delay !== undefined && delay >= 0 && delay < 5000) this.delay += (delay - this.delay) * 0.05;
    this.log.push([at, n]);
    while (this.log.length && at - this.log[0][0] > 2) this.log.shift();
  }
  /** Po wstrzymaniu strumienia przerwa nie jest błędem transmisji. */
  pause() {
    this.last = null;
    this.log = [];
  }
  get rate(): { hz: number; packets: number } {
    const l = this.log;
    const span = l.length > 1 ? l[l.length - 1][0] - l[0][0] : 0;
    if (span < 0.2) return { hz: 0, packets: 0 };
    return { hz: l.slice(1).reduce((s, x) => s + x[1], 0) / span, packets: (l.length - 1) / span };
  }
}
