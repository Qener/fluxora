import type { Fx, Levels } from './types.ts';
// Effects Engine: tor efektów wspólny dla wszystkich głosów.
// wejście -> HP -> LP -> przester -> chorus -> (sucho + delay + echo + pogłos) -> tremolo -> limiter -> wyjście

const curve = (f: (x: number) => number) => {
  const c = new Float32Array(2049);
  for (let i = 0; i < 2049; i++) c[i] = f(i / 1024 - 1);
  return c;
};

export class EffectsEngine {
  ac: BaseAudioContext;
  n: Record<string, any> = {};
  input: GainNode;
  sum: GainNode;
  out: AudioNode;
  limiter: DynamicsCompressorNode;
  analyser: AnalyserNode;
  mute: GainNode;
  /** Render offline: zmiana pogłosu bez opóźnienia. */
  instant = false;
  private conv: { c: ConvolverNode; g: GainNode; on: boolean }[];
  private pre!: AudioNode;
  private longest = 12;
  private ci = 0;
  private steps!: WaveShaperNode;
  private levelsN = 0;
  private revT = 0;
  private rt?: ReturnType<typeof setTimeout>;
  private buf?: Uint8Array<ArrayBuffer>;
  private wav?: Float32Array<ArrayBuffer>;

  constructor(ac: BaseAudioContext) {
    this.ac = ac;
    const G = (v = 1) => {
      const g = ac.createGain();
      g.gain.value = v;
      return g;
    };
    const F = (t: BiquadFilterType, f: number, q = 0.7) => {
      const b = ac.createBiquadFilter();
      b.type = t;
      b.frequency.value = f;
      b.Q.value = q;
      return b;
    };
    const D = (t: number, m = 2) => {
      const d = ac.createDelay(m);
      d.delayTime.value = t;
      return d;
    };
    const L = (hz: number, amt: number, param: AudioParam) => {
      const o = ac.createOscillator(),
        g = G(amt);
      o.frequency.value = hz;
      o.connect(g).connect(param);
      o.start();
      return g;
    };
    const n = this.n;

    this.input = G();
    n.hp = F('highpass', 25);
    n.lp = F('lowpass', 18000);
    this.input.connect(n.hp).connect(n.lp);

    // przester: równoległa ścieżka z tanh
    n.clean = G(1);
    n.pre = G(1);
    n.dirty = G(0);
    const sh = ac.createWaveShaper();
    sh.curve = curve((x: number) => Math.tanh(x * 2.2));
    sh.oversample = '2x';
    const bus = G();
    n.lp.connect(n.clean).connect(bus);
    n.lp.connect(n.pre).connect(sh).connect(n.dirty).connect(bus);

    // chorus: dwie modulowane linie rozłożone w stereo
    // redukcja rozdzielczości: schodkowa krzywa w równoległej ścieżce
    n.cClean = G(1);
    n.cDirty = G(0);
    this.steps = ac.createWaveShaper();
    const mid = G();
    bus.connect(n.cClean).connect(mid);
    bus.connect(this.steps).connect(n.cDirty).connect(mid);

    const dry = (n.dry = G());
    // phaser: cztery filtry wszechprzepustowe z wolnym LFO, zmieszane z sygnałem czystym
    n.ph = G(0);
    let ap: AudioNode = n.ph;
    for (const hz of [420, 780, 1500, 2700]) {
      const a = F('allpass', hz, 0.6);
      L(0.27, 1300, a.detune);
      ap = ap.connect(a);
    }
    mid.connect(n.ph);
    ap.connect(dry);
    mid.connect(dry);
    n.cho = G(0);
    mid.connect(n.cho);
    [
      [0.013, 0.6, -0.9],
      [0.021, 0.83, 0.9]
    ].forEach(([t, hz, p]) => {
      const d = D(t, 0.1),
        pan = ac.createStereoPanner();
      pan.pan.value = p;
      L(hz, 0.0032, d.delayTime);
      n.cho.connect(d).connect(pan).connect(dry);
    });

    this.sum = G();
    dry.connect(this.sum);

    // delay: ping-pong zsynchronizowany z tempem
    n.del = G(0);
    n.dl = D(0.4, 3);
    n.dr = D(0.4, 3);
    n.dfb = G(0.4);
    const pl = ac.createStereoPanner(),
      pr = ac.createStereoPanner(),
      dhp = F('highpass', 180);
    pl.pan.value = -0.75;
    pr.pan.value = 0.75;
    const delOut = G();
    dry.connect(n.del).connect(dhp).connect(n.dl);
    n.dl.connect(pl).connect(delOut);
    n.dl.connect(n.dr);
    n.dr.connect(pr).connect(delOut);
    n.dr.connect(n.dfb).connect(n.dl);
    delOut.connect(this.sum);

    // echo: "taśma" z ciemniejszymi powtórkami i kołysaniem
    n.echo = G(0);
    n.et = D(0.42, 2);
    n.efb = G(0.45);
    const elp = F('lowpass', 1900),
      ehp = F('highpass', 140),
      esh = ac.createWaveShaper();
    esh.curve = curve((x: number) => Math.tanh(x * 1.4) / 1.4);
    L(0.7, 0.0016, n.et.delayTime);
    dry.connect(n.echo).connect(n.et).connect(elp).connect(ehp).connect(esh).connect(n.efb).connect(n.et);
    const eOut = G(0.9);
    esh.connect(eOut).connect(this.sum);

    // pogłos: splot z syntetyczną odpowiedzią; dwie kopie, by zmiana długości była przenikaniem bez trzasku
    n.rev = G(0);
    dry.connect(n.rev);
    delOut.connect(n.rev);
    eOut.connect(n.rev);
    const pd = D(0.018, 0.1);
    n.rev.connect(pd);
    this.conv = [0, 1].map(() => {
      const c = ac.createConvolver(),
        g = G(0);
      c.connect(g).connect(this.sum);
      return { c, g, on: false };
    });
    this.pre = pd;
    this.ci = 0;
    this.revT = 0;

    // tremolo + master + limiter (kompresor o wysokim stopniu i miękkie obcinanie jako ostatnia zapora)
    n.trem = G(1);
    n.master = G(0.8);
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -9;
    lim.knee.value = 6;
    lim.ratio.value = 20;
    lim.attack.value = 0.002;
    lim.release.value = 0.16;
    const post = G(0.88),
      clip = ac.createWaveShaper();
    clip.curve = curve((x: number) => {
      const a = Math.abs(x),
        k = 0.7;
      return a < k ? x : Math.sign(x) * (k + (0.97 - k) * Math.tanh((a - k) / (0.97 - k)));
    });
    this.sum.connect(n.trem).connect(n.master).connect(lim).connect(post).connect(clip);
    this.out = clip;
    this.limiter = lim;
    this.analyser = ac.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.72;
    clip.connect(this.analyser);
    this.mute = G(1);
    clip.connect(this.mute).connect(ac.destination);
  }
  to(p: AudioParam, v: number, tc = 0.04) {
    const t = this.ac.currentTime;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(v, t, tc);
  }
  /** Ostatnie pogłosy zostają w pamięci: zmiana zestawu nie liczy ich od nowa w trakcie gry. */
  private rooms = new Map<string, AudioBuffer>();
  impulse(sec: number) {
    const key = sec.toFixed(1),
      old = this.rooms.get(key);
    if (old) return old;
    const b = this.room(sec);
    if (this.rooms.size > 5) this.rooms.delete(this.rooms.keys().next().value!);
    this.rooms.set(key, b);
    return b;
  }
  private room(sec: number) {
    const ac = this.ac,
      sr = ac.sampleRate,
      len = Math.floor(sr * sec),
      b = ac.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      const fall = Math.exp(-6.2 / len),
        rise = sr * 0.006;
      let lp = 0,
        e = 1,
        k = 0;
      for (let i = 0; i < len; i++) {
        if (!(i & 63)) k = 0.75 * (1 - i / len) ** 1.5 + 0.06;
        lp += k * (Math.random() * 2 - 1 - lp);
        d[i] = lp * e * (i < rise ? i / rise : 1);
        e *= fall;
      }
    }
    return b;
  }
  apply(fx: Fx, bpm: number) {
    this.fxNow = fx;
    this.bpmNow = bpm;
    const n = this.n,
      to = this.to.bind(this);
    to(n.hp.frequency, fx.hp);
    to(n.lp.frequency, fx.lp);
    to(n.clean.gain, 1 - fx.drive * 0.9);
    to(n.pre.gain, 1 + fx.drive ** 1.5 * 16);
    to(n.dirty.gain, fx.drive > 0.01 ? (fx.drive * 0.42) / (1 + fx.drive * 0.6) : 0);
    const crush = fx.crush || 0,
      levels = Math.round(2 ** (8 - crush * 6.2));
    to(n.cClean.gain, crush > 0.01 ? Math.max(0, 1 - crush * 1.4) : 1);
    to(n.cDirty.gain, crush > 0.01 ? Math.min(1, crush * 1.4) : 0);
    if (crush > 0.01 && levels !== this.levelsN) {
      this.levelsN = levels;
      this.steps.curve = curve((x) => Math.round(x * levels) / levels);
    }
    to(n.ph.gain, (fx.phas || 0) * 0.95);
    to(n.cho.gain, fx.chorus * 0.75);
    to(n.del.gain, fx.delay * 0.85);
    const t = Math.min(2.9, (fx.delDiv * 60) / bpm);
    to(n.dl.delayTime, t, 0.12);
    to(n.dr.delayTime, t, 0.12);
    to(n.dfb.gain, Math.min(0.9, fx.delFb) * 0.92);
    to(n.echo.gain, fx.echo * 0.85);
    to(n.et.delayTime, fx.echoT, 0.15);
    to(n.efb.gain, Math.min(0.75, fx.echoFb) * 1.15);
    to(n.rev.gain, fx.rev * 1.5);
    const time = Math.min(this.longest, fx.revT);
    if (fx.rev < 0.005) {
      // bez pogłosu splot nie liczy się wcale
      clearTimeout(this.rt);
      if (this.revT) this.rt = setTimeout(() => this.rest(), 1500);
    } else if (Math.abs(time - this.revT) > 0.05) {
      clearTimeout(this.rt);
      const f = () => this.swap(time);
      if (this.revT && !this.instant) this.rt = setTimeout(f, 180);
      else f();
    }
  }
  swap(sec: number) {
    this.revT = sec;
    this.ci ^= 1;
    const a = this.conv[this.ci],
      b = this.conv[this.ci ^ 1];
    a.c.buffer = this.impulse(sec);
    this.wire(a, true);
    this.to(a.g.gain, 1, 0.12);
    this.to(b.g.gain, 0, 0.12);
    // wyciszona kopia przestaje liczyć: dwa sploty naraz to jedna trzecia kosztu całego dźwięku
    if (this.instant) this.wire(b, false);
    else {
      clearTimeout(this.idle);
      this.idle = setTimeout(() => this.conv[this.ci] === a && this.wire(b, false), 900);
    }
  }
  private idle?: ReturnType<typeof setTimeout>;
  private wire(x: { c: ConvolverNode; on: boolean }, on: boolean) {
    if (x.on === on) return;
    x.on = on;
    if (on) this.pre.connect(x.c);
    else this.pre.disconnect(x.c);
  }
  private rest() {
    this.revT = 0;
    for (const x of this.conv) this.wire(x, false);
  }
  /** Najdłuższy dozwolony pogłos: na słabszym telefonie krótszy. */
  limitRoom(max: number) {
    if (max === this.longest) return;
    this.longest = max;
    this.fxNow && this.apply(this.fxNow, this.bpmNow);
  }
  private fxNow?: Fx;
  private bpmNow = 100;
  levels(): Levels {
    // pasma 0..1 dla Visual Engine
    const a = this.analyser,
      f = (this.buf ||= new Uint8Array(a.frequencyBinCount)),
      w = (this.wav ||= new Float32Array(a.fftSize));
    a.getByteFrequencyData(f);
    a.getFloatTimeDomainData(w);
    const band = (lo: number, hi: number) => {
      let s = 0,
        i0 = Math.max(1, Math.floor((lo / this.ac.sampleRate) * 1024)),
        i1 = Math.ceil((hi / this.ac.sampleRate) * 1024);
      for (let i = i0; i < i1; i++) s += f[i];
      return s / (i1 - i0) / 255;
    };
    let r = 0;
    for (const v of w) r += v * v;
    return {
      rms: Math.min(1, Math.sqrt(r / w.length) * 3.2),
      low: band(40, 200),
      mid: band(200, 1800),
      high: band(1800, 9000)
    };
  }
}
