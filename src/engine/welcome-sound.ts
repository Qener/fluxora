// Dźwięk otwarcia FLUXORA: kropla i narastający powiew, potem rozkwit akordu z basem i połyskiem.
// Ma własny AudioContext, osobny od instrumentu, więc nie może trafić do nagrania, pętli ani eksportu.

export const MOTIF_SECONDS = 4.2;
/** Chwila rozkwitu akordu: na nią trafia fala światła na ekranie. */
export const BLOOM_AT = 0.78;
const LEVEL = 0.62;

/** Rozpisuje dźwięk w podanym kontekście. Zwraca węzeł głośności i analizator dla obrazu. */
export function scheduleMotif(ac: BaseAudioContext, at: number) {
  const end = at + MOTIF_SECONDS;
  const bloom = at + BLOOM_AT;
  const G = (v = 1) => {
    const x = ac.createGain();
    x.gain.value = v;
    return x;
  };
  const out = G(LEVEL);
  const limit = ac.createDynamicsCompressor();
  limit.threshold.value = -12;
  limit.ratio.value = 12;
  limit.attack.value = 0.004;
  const meter = ac.createAnalyser();
  meter.fftSize = 512;
  out.connect(limit).connect(meter).connect(ac.destination);

  // przestrzeń: szeroki pogłos oraz echo odbijane między kanałami
  const dry = G();
  const room = ac.createConvolver();
  const n = Math.floor(ac.sampleRate * 2.4);
  const b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      lp += (0.6 - (0.45 * i) / n) * (Math.random() * 2 - 1 - lp);
      d[i] = lp * Math.min(1, i / 500) * Math.exp((-6.5 * i) / n);
    }
  }
  room.buffer = b;
  dry.connect(out);
  dry.connect(room).connect(G(0.42)).connect(out);
  const echo = G(0.34);
  let tap: AudioNode = echo;
  for (const [time, side] of [
    [0.19, -0.8],
    [0.19, 0.8],
    [0.19, -0.5]
  ]) {
    const d = ac.createDelay(0.5);
    const p = ac.createStereoPanner();
    const fall = G(0.6);
    d.delayTime.value = time;
    p.pan.value = side;
    tap.connect(d).connect(fall).connect(p).connect(dry);
    tap = fall;
  }

  /** Głos: oscylator z obwiednią wykładniczą, bez skoków na brzegach. */
  const tone = (
    type: OscillatorType,
    hz: number,
    t: number,
    level: number,
    attack: number,
    fall: number,
    pan = 0,
    to: AudioNode = dry,
    cents = 0
  ) => {
    const o = ac.createOscillator();
    const e = G(0);
    const p = ac.createStereoPanner();
    o.type = type;
    o.frequency.value = hz;
    o.detune.value = cents;
    p.pan.value = pan;
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(level, t + attack);
    e.gain.setTargetAtTime(0, t + attack, fall);
    o.connect(e).connect(p).connect(to);
    o.start(t);
    o.stop(Math.min(end, t + attack + fall * 8));
    return { o, e };
  };
  /** Szklany dzwonek: nośna i szybko gasnący modulator. */
  const bell = (hz: number, t: number, level: number, pan: number, fall: number) => {
    const { o, e } = tone('sine', hz, t, level, 0.006, fall, pan);
    const m = ac.createOscillator();
    const depth = G(0);
    m.frequency.value = hz * 2.76;
    depth.gain.setValueAtTime(hz * 1.5, t);
    depth.gain.setTargetAtTime(0, t, 0.07);
    m.connect(depth).connect(o.frequency);
    m.start(t);
    m.stop(Math.min(end, t + 1));
    e.connect(echo);
  };

  // 1. od pierwszej chwili: wznoszące się krople C5, G5, D6, E6, G6
  [523.25, 783.99, 1174.66, 1318.51, 1567.98].forEach((hz, i) =>
    bell(hz, at + i * 0.135, 0.32 - i * 0.03, (i % 2 ? 1 : -1) * (0.15 + i * 0.13), 0.22)
  );
  // 2. powiew, który otwiera się aż do rozkwitu
  const air = ac.createBufferSource();
  const an = Math.floor(ac.sampleRate * 2.2);
  const ab = ac.createBuffer(2, an, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ab.getChannelData(c);
    for (let i = 0; i < an; i++) d[i] = Math.random() * 2 - 1;
  }
  air.buffer = ab;
  const band = ac.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 1.4;
  band.frequency.setValueAtTime(260, at);
  band.frequency.exponentialRampToValueAtTime(5200, bloom);
  band.frequency.exponentialRampToValueAtTime(700, bloom + 1.2);
  const ae = G(0);
  ae.gain.setValueAtTime(0, at);
  ae.gain.linearRampToValueAtTime(0.035, at + 0.12);
  ae.gain.linearRampToValueAtTime(0.2, bloom - 0.02);
  ae.gain.setTargetAtTime(0, bloom, 0.22);
  air.connect(band).connect(ae).connect(dry);
  air.start(at);
  air.stop(at + 2.1);
  // 3. rozkwit: bas opadający na C2 i szeroki akord Cmaj9 z otwierającym się filtrem
  const sub = tone('sine', 65.41, bloom - 0.03, 0.5, 0.03, 0.5);
  sub.o.frequency.setValueAtTime(150, bloom - 0.03);
  sub.o.frequency.exponentialRampToValueAtTime(65.41, bloom + 0.12);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 2.2;
  lp.frequency.setValueAtTime(240, at);
  lp.frequency.exponentialRampToValueAtTime(3600, bloom + 0.28);
  lp.frequency.exponentialRampToValueAtTime(520, bloom + 2.8);
  lp.connect(dry);
  [130.81, 196, 246.94, 293.66, 329.63].forEach((hz, i) => {
    for (const side of [-1, 1])
      tone('sawtooth', hz, at + 0.3, 0.052, BLOOM_AT - 0.26, 1.05, side * (0.25 + i * 0.13), lp, side * (5 + i));
    tone('triangle', hz * 2, bloom, 0.04, 0.12, 0.6, i % 2 ? 0.4 : -0.4);
  });
  // 4. podpis: trzy jasne tony nad akordem i gasnące iskry
  bell(1046.5, bloom, 0.2, 0, 0.7);
  bell(1567.98, bloom + 0.2, 0.15, 0.45, 0.5);
  bell(2349.32, bloom + 0.4, 0.12, -0.45, 0.6);
  [3135.96, 2637.02, 3951.07, 3135.96].forEach((hz, i) =>
    bell(hz, bloom + 0.75 + i * 0.17, 0.03, i % 2 ? 0.8 : -0.8, 0.18)
  );
  // łagodne domknięcie ogona
  out.gain.setValueAtTime(LEVEL, end - 0.7);
  out.gain.linearRampToValueAtTime(0, end);
  return { out, meter };
}

/** Raz na uruchomienie strony: powrót z tła i obrót ekranu nie tworzą modułu od nowa. */
let spent = false;
export type WelcomeState = 'off' | 'waiting' | 'playing' | 'done';

export class WelcomeSound {
  state: WelcomeState = 'off';
  /** Początek dźwięku: obraz planuje falę światła na moment rozkwitu. */
  onBloom?: () => void;
  private ac: AudioContext | null = null;
  private out: GainNode | null = null;
  private meter: AnalyserNode | null = null;
  private wave = new Float32Array(512);
  private since = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private focus: (on: boolean) => Promise<boolean>;

  /** focus: pyta system, czy wolno zagrać (inna muzyka, tryb cichy), i oddaje ogniskowanie dźwięku po motywie. */
  constructor(focus: (on: boolean) => Promise<boolean>) {
    this.focus = focus;
  }
  /** Wołane przy pojawieniu się logo. Przeglądarka może zablokować dźwięk do pierwszego dotknięcia: wtedy stan to „waiting”. */
  async play() {
    if (spent || document.hidden) return;
    spent = true;
    this.state = 'waiting';
    try {
      if (!(await this.focus(true))) return this.close();
      if (this.state !== 'waiting') return;
      const ac = (this.ac = new AudioContext());
      // rusza w pierwszej chwili, w której system na to pozwoli
      ac.onstatechange = () => this.ring();
      void ac.resume().catch(() => {});
      this.ring();
    } catch {
      this.close(); // brak dźwięku nie może zatrzymać wejścia
    }
  }
  /** Dowolne dotknięcie ekranu startowego: zgoda przeglądarki na dźwięk, jeśli na nią czekał. */
  unlock() {
    if (this.state === 'waiting') void this.ac?.resume().catch(() => this.close());
  }
  /** Play: dźwięk łagodnie schodzi pod instrument. Jeśli dopiero się zaczął, wybrzmiewa do końca. */
  enter() {
    if (this.state === 'waiting') return this.unlock();
    if (this.state === 'playing' && performance.now() - this.since > 900) this.fade(0.4);
  }
  /** Głośność teraz (0–1), dla wstęg wokół przycisku. */
  get level() {
    if (!this.meter) return 0;
    this.meter.getFloatTimeDomainData(this.wave);
    let e = 0;
    for (const v of this.wave) e += v * v;
    return Math.min(1, Math.sqrt(e / this.wave.length) * 4.5);
  }
  fade(tc = 0.05) {
    const { ac, out } = this;
    if (this.state !== 'playing' || !ac || !out) return this.close();
    this.state = 'done';
    const t = ac.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setTargetAtTime(0, t, tc);
    this.later(tc * 8);
  }
  private ring() {
    const ac = this.ac;
    if (this.state !== 'waiting' || !ac || ac.state !== 'running') return;
    if (document.hidden) return this.close();
    this.state = 'playing';
    this.since = performance.now();
    const { out, meter } = scheduleMotif(ac, ac.currentTime + 0.02);
    this.out = out;
    this.meter = meter;
    this.onBloom?.();
    this.later(MOTIF_SECONDS + 0.3);
  }
  private later(sec: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.close(), sec * 1000);
  }
  close() {
    clearTimeout(this.timer);
    const ac = this.ac;
    this.ac = this.out = this.meter = null;
    if (this.state === 'done' && !ac) return;
    this.state = 'done';
    void ac?.close().catch(() => {});
    void this.focus(false).catch(() => {});
  }
}
