// Transport: wspólny zegar muzyczny (BPM) oparty na zegarze audio, z planowaniem zdarzeń z wyprzedzeniem.
export class Transport {
  bpm: number;
  origin: number;
  private clockFn: () => number;
  private next = 0;
  /** Zapas planowania w sekundach. */
  ahead = 0.15;
  private steps: ((step: number, t: number) => void)[] = [];

  constructor(clock: () => number, bpm: number) {
    this.clockFn = clock;
    this.bpm = bpm;
    this.origin = clock();
  }
  clock() {
    return this.clockFn();
  }
  beatAt(t: number) {
    return ((t - this.origin) * this.bpm) / 60;
  }
  timeAt(b: number) {
    return this.origin + (b * 60) / this.bpm;
  }
  get beat() {
    return this.beatAt(this.clock());
  }
  resync() {
    this.next = Math.ceil(this.beat * 4 - 0.001);
  }
  setBpm(b: number) {
    const now = this.clock(),
      x = this.beatAt(now);
    this.bpm = b;
    this.origin = now - (x * 60) / b;
    this.resync();
  }
  onStep(f: (step: number, t: number) => void) {
    this.steps.push(f);
  }
  tick() {
    // wołane co ok. 25 ms
    const now = this.clock();
    if (this.timeAt(this.next / 4) < now - 0.2) this.resync();
    while (this.timeAt(this.next / 4) < now + this.ahead) {
      const t = this.timeAt(this.next / 4);
      for (const f of this.steps) f(this.next, t);
      this.next++;
    }
  }
}
