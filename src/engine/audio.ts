import { cutSample, SAMPLES } from './samples.ts';
import { EffectsEngine } from './effects.ts';
import { BASE_PATCH, layersOf, perfOf, zoneHit } from './sound.ts';
import {
  BODIES,
  FRAME_CURVES,
  GRAIN_HZ,
  grainBuffer,
  noiseBuffer,
  PARTIALS,
  stringBuffer,
  VOWELS,
  wavetable
} from './tables.ts';
import type {
  BodyId,
  Fx,
  GrainSource,
  Layer,
  Mapped,
  NoiseKind,
  Patch,
  Perf,
  Program,
  Wave,
  Wavetable
} from './types.ts';
import { clamp, lerp } from './util.ts';

// Audio Engine: polifoniczny syntezator. Jeden gest uruchamia jeden głos na każdej warstwie.
// Wysokość jest liczona w centach na jednym ConstantSource i podana do wszystkich oscylatorów,
// dlatego portamento jest równe muzycznie, a vibrato i LFO po prostu się do niego dodają.

/** Wyrównanie głośności kształtów fali. */
const WAVE_LEVEL: Record<Wave, number> = { sine: 0.85, triangle: 0.95, sawtooth: 0.5, square: 0.42 };
const patchCache = new WeakMap<object, Patch>();
/** Uzupełnia brakujące pola (nagrania ze starszych wersji). */
const full = (p: Patch): Patch => {
  if (p.eng && p.mx) return p;
  let f = patchCache.get(p);
  if (!f) patchCache.set(p, (f = { ...BASE_PATCH, ...p }));
  return f;
};

// Kanał = jedna warstwa jednej ścieżki: własne LFO, tremolo, rezonans korpusu, przesterowanie i poziom.
// Dzięki temu każdą ścieżkę sesji można po nagraniu przełączyć na inne brzmienie.
class Channel {
  en: AudioEngine;
  last: { cents: number; off?: number } | null = null;
  vib: OscillatorNode;
  lfo: OscillatorNode;
  lfo2: OscillatorNode;
  lfoF: GainNode;
  lfoP: GainNode;
  lfoA: GainNode;
  bus: GainNode;
  level: GainNode;
  private drive: { clean: GainNode; pre: GainNode; dirty: GainNode };
  private tail: GainNode;
  private dry: GainNode;
  private body: { id: BodyId; f: BiquadFilterNode[]; g: GainNode } | null = null;
  private patch?: Patch;

  constructor(en: AudioEngine) {
    const ac = en.ac,
      G = (v: number) => {
        const g = ac.createGain();
        g.gain.value = v;
        return g;
      },
      O = (hz: number) => {
        const o = ac.createOscillator();
        o.frequency.value = hz;
        o.start();
        return o;
      };
    this.en = en;
    this.vib = O(5.2);
    this.lfo = O(0.4);
    this.lfo2 = O(0.15);
    this.lfoF = G(0);
    this.lfoP = G(0);
    this.lfoA = G(0);
    this.bus = G(1);
    this.level = G(1);
    this.lfo.connect(this.lfoF);
    this.lfo.connect(this.lfoP);
    const soft = ac.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 40;
    this.lfo.connect(soft).connect(this.lfoA).connect(this.bus.gain); // prostokątne LFO bez trzasków
    const clean = G(1),
      pre = G(1),
      dirty = G(0),
      sh = ac.createWaveShaper();
    sh.curve = en.tanh;
    this.drive = { clean, pre, dirty };
    this.tail = G(1);
    this.dry = G(1);
    this.bus.connect(clean).connect(this.tail);
    this.bus.connect(pre).connect(sh).connect(dirty).connect(this.tail);
    this.tail.connect(this.dry).connect(this.level);
    this.level.connect(en.bus);
  }
  apply(p: Patch) {
    if (this.patch === p) return;
    this.patch = p;
    const to = this.en.fx.to.bind(this.en.fx);
    to(this.vib.frequency, p.vibR);
    to(this.lfo.frequency, p.lfoR);
    to(this.lfo2.frequency, p.l2R);
    if (this.lfo.type !== p.lfoT) this.lfo.type = p.lfoT;
    if (this.lfo2.type !== p.l2T) this.lfo2.type = p.l2T;
    to(this.lfoF.gain, p.lfoF * 1200);
    to(this.lfoP.gain, p.lfoP);
    to(this.lfoA.gain, p.lfoA * 0.5);
    to(this.bus.gain, 1 - p.lfoA * 0.5);
    to(this.drive.clean.gain, 1 - p.drv);
    to(this.drive.pre.gain, 1 + p.drv * 9);
    to(this.drive.dirty.gain, p.drv * 0.45);
    this.resonance(p);
  }
  private resonance(p: Patch) {
    const ac = this.en.ac,
      to = this.en.fx.to.bind(this.en.fx);
    if (this.body && this.body.id !== p.body) {
      const old = this.body;
      to(old.g.gain, 0, 0.02);
      for (const f of old.f) this.tail.disconnect(f);
      setTimeout(() => old.g.disconnect(), 300);
      this.body = null;
    }
    if (p.body !== 'none' && !this.body) {
      const bands: [number, number, number][] =
        p.body === 'vowel' ? VOWELS[0].map((hz, i) => [hz, 7 + i * 2, [1, 0.6, 0.32][i]]) : BODIES[p.body];
      const g = ac.createGain();
      g.gain.value = 0;
      const f = bands.map(([hz, q, lvl]) => {
        const b = ac.createBiquadFilter(),
          l = ac.createGain();
        b.type = 'bandpass';
        b.frequency.value = hz;
        b.Q.value = q;
        l.gain.value = lvl;
        this.tail.connect(b).connect(l).connect(g);
        return b;
      });
      g.connect(this.level);
      this.body = { id: p.body, f, g };
    }
    to(this.dry.gain, p.body === 'none' ? 1 : 1 - p.bm * 0.92);
    if (this.body) to(this.body.g.gain, p.bm * (p.body === 'vowel' ? 2.6 : 1.5));
    if (p.body === 'vowel') this.vowel(p.vow);
  }
  /** Przejście między samogłoskami A, E, I, O, U (0..4). */
  vowel(v: number, t?: number) {
    if (this.body?.id !== 'vowel') return;
    const c = clamp(v, 0, 3.999),
      i = Math.floor(c);
    this.body.f.forEach((f, k) => {
      const hz = lerp(VOWELS[i][k], VOWELS[i + 1][k], c - i),
        at = this.en.time(t);
      f.frequency.cancelScheduledValues(at);
      f.frequency.setTargetAtTime(hz, at, 0.05);
    });
  }
  gain(v: number) {
    this.en.fx.to(this.level.gain, v, 0.02);
  }
  drop(sec: number) {
    const t = this.en.ac.currentTime + sec;
    this.vib.onended = () => this.level.disconnect();
    for (const o of [this.vib, this.lfo, this.lfo2]) o.stop(t);
  }
}

/** Liczby, które można zmieniać w trzymanej nucie. Reszta opisuje budowę głosu i działa od następnej nuty. */
const LIVE: (keyof Patch)[] = [
  ...(['cut', 'res', 'fmI', 'fm2I', 'noise', 'vibD', 'pos', 'a', 'd', 's', 'r', 'fenv', 'fa', 'fd', 'fs'] as const),
  ...(['ma', 'md', 'ms', 'l1', 'l2', 'l3', 'aT', 'aD', 'rmD', 'gD', 'gS', 'gJ', 'gO', 'wid', 'vow', 'gain'] as const),
  ...(['smT', 'smC'] as const)
];
const LIVE_LAYER = ['gain', 'pan', 'trans', 'cut', 'att', 'rel'] as const;

interface VoiceParams {
  cents: number;
  gain: number;
  cut: number;
  fm: number;
  noise: number;
  vib: number;
  pan: number;
  pos: number;
  res: number;
  morph: number;
}

class Voice {
  readonly L: Layer;
  readonly p: Patch;
  readonly f: Perf;
  readonly ch: Channel;
  m: Mapped;
  hits = 0;
  dead = false;
  wait = false;
  cost = 2;
  key = 0;
  struck = 0;
  born: number;
  private en: AudioEngine;
  private first: Patch;
  private rand = Math.random() * 2 - 1;
  private end = 0;
  private src: AudioScheduledSourceNode[] = [];
  private hit: ((t: number) => void)[] = [];
  private upd: ((v: VoiceParams, go: (a: AudioParam, v: number, tc: number) => void, t: number) => void)[] = [];
  private pitch: ConstantSourceNode;
  private pb: GainNode;
  private vib: GainNode;
  private filters: BiquadFilterNode[];
  private mix: GainNode;
  private fm: GainNode;
  private fmEnv: GainNode;
  private vca: GainNode;
  private amp: GainNode;
  private trem: GainNode;
  private pan: StereoPannerNode;
  private posIn: ConstantSourceNode | null = null;
  private grains: { next: number; buf: AudioBuffer; own?: boolean } | null = null;
  private now: VoiceParams;
  /** Numer warstwy, za której ustawieniami idzie trzymana nuta; -1 = brzmienie przypięte na stałe. */
  readonly slot: number;

  constructor(
    en: AudioEngine,
    ch: Channel,
    L: Layer,
    f: Perf,
    first: Patch,
    m: Mapped,
    t: number,
    from?: number,
    slot = -1
  ) {
    const ac = en.ac,
      p = (this.p = slot < 0 ? full(L.patch) : { ...full(L.patch) });
    this.en = en;
    this.ch = ch;
    this.slot = slot;
    this.L = slot < 0 ? L : { ...L };
    this.f = f;
    this.first = first;
    this.m = m;
    this.born = this.struck = t;
    this.key = Math.round(m.midi);
    const v = (this.now = this.params(m));
    this.pitch = ac.createConstantSource();
    this.pitch.offset.value = from ?? v.cents;
    this.add(this.pitch, t);
    this.pb = this.G(1);
    this.pitch.connect(this.pb);
    this.vib = this.G(v.vib);
    ch.vib.connect(this.vib).connect(this.pb);
    ch.lfoP.connect(this.pb);

    this.mix = this.G(1);
    const kt = this.G(p.track);
    this.pitch.connect(kt);
    this.filters = (p.f24 ? [0.6, 1] : [1]).map((q) => {
      const b = ac.createBiquadFilter();
      b.type = p.ft;
      b.Q.value = p.res * q;
      b.frequency.value = p.cut;
      b.detune.value = v.cut * 1200;
      if (!en.fine) for (const a of [b.frequency, b.detune, b.Q]) a.automationRate = 'k-rate';
      kt.connect(b.detune);
      ch.lfoF.connect(b.detune);
      return b;
    });
    this.fm = this.G(0);
    this.fmEnv = this.G(1);
    this.vca = this.G(0);
    this.amp = this.G(v.gain);
    this.trem = this.G(1);
    this.pan = ac.createStereoPanner();
    this.pan.pan.value = v.pan;

    this.source(t);
    if (p.noise > 0.005 && p.eng !== 'noise') this.noiseLayer(t, (x) => x.noise * 5);

    let node: AudioNode = this.mix;
    for (const b of this.filters) node = node.connect(b);
    node.connect(this.vca).connect(this.amp).connect(this.trem).connect(this.pan).connect(ch.bus);
    this.matrix(t);
    this.set(m, t, true);
    if (!f.gate) this.trigger(t);
  }
  private G(v: number) {
    const g = this.en.ac.createGain();
    g.gain.value = v;
    return g;
  }
  private add(n: AudioScheduledSourceNode, t: number) {
    n.start(t);
    this.src.push(n);
  }
  private osc(type: Wave | PeriodicWave, ratio: number, cents: number, t: number, to: AudioNode, level = 1) {
    const o = this.en.ac.createOscillator();
    if (type instanceof PeriodicWave) o.setPeriodicWave(type);
    else o.type = type;
    o.frequency.value = 440 * ratio;
    o.detune.value = cents;
    if (!this.en.fine) o.detune.automationRate = 'k-rate';
    this.pb.connect(o.detune);
    if (level === 1) o.connect(to);
    else o.connect(this.G(level)).connect(to);
    this.add(o, t);
    this.cost += 0.5;
    return o;
  }

  // --- źródła dźwięku: każda technika buduje inny układ ---
  private source(t: number) {
    const p = this.p;
    switch (p.eng) {
      case 'add':
        return this.additive(t);
      case 'fm':
        return this.operators(t);
      case 'ring':
        return this.ring(t);
      case 'wave':
        return this.waves(t);
      case 'grain':
        this.grains = { next: t, buf: this.en.grain(p.gs) };
        this.cost += 4;
        return;
      case 'string':
        return this.string(t);
      case 'sample':
        return this.sample(t);
      case 'perc':
        return this.drum(t);
      case 'noise':
        return this.noiseLayer(t, () => 4.5, true);
      default:
        return this.subtractive(t);
    }
  }
  /** Do trzech oscylatorów, pierwszy w unisono rozłożonym w stereo. */
  private subtractive(t: number, out: AudioNode = this.mix) {
    const p = this.p,
      ac = this.en.ac;
    // modulacja podłączona tylko wtedy, gdy ma źródło: pusta i tak kosztowałaby pełne liczenie
    const fm = p.fmI > 0 || this.m.fm !== undefined || this.f.swirl > 0.9 || p.mx.some((m) => m[1] === 'fm' && m[2]);
    if (fm) this.osc('sine', p.fmR, 0, t, this.fm);
    const list: [Wave, number, number, number][] = [
      [p.o1, p.l1, 0, 0],
      [p.o2, p.l2, p.s2, p.d2],
      [p.o3, p.l3, p.s3, p.d3]
    ];
    list.forEach(([type, level, s, d], i) => {
      if (level < 0.005) return;
      const n = i === 0 ? Math.max(1, Math.round(p.uni * this.en.thrift)) : 1,
        g = this.G(0);
      let sides: GainNode[] | null = null;
      if (n > 1 && p.wid > 0.02) {
        const merge = ac.createChannelMerger(2);
        sides = [this.G(1), this.G(1)];
        sides.forEach((x, k) => x.connect(merge, 0, k));
        merge.connect(g);
      }
      for (let k = 0; k < n; k++) {
        const u = n > 1 ? (2 * k) / (n - 1) - 1 : 0,
          drift = (Math.random() - 0.5) * 3,
          lv = 1 / Math.sqrt(n);
        if (sides) {
          const a = ac.createGain(),
            side = (k % 2 ? 1 : -1) * p.wid * (u === 0 ? 0 : 1);
          a.gain.value = lv * (side > 0 ? 1 - side : 1) * 1.2;
          const b = this.G(lv * (side < 0 ? 1 + side : 1) * 1.2);
          const o = this.osc(type, 1, s * 100 + d + drift + u * p.spr, t, a);
          o.connect(b);
          a.connect(sides[0]);
          b.connect(sides[1]);
          if (fm) this.fm.connect(o.frequency);
        } else {
          const o = this.osc(type, 1, s * 100 + d + drift + u * p.spr, t, g, lv);
          if (fm) this.fm.connect(o.frequency);
        }
      }
      g.connect(out);
      const lvl = level * WAVE_LEVEL[type];
      this.upd.push((v, go) => go(g.gain, lvl * (i ? 0.4 + 1.2 * v.morph : 1.2 - 0.4 * v.morph), 0.04));
    });
  }
  /** Suma sinusów. Każda składowa może gasnąć w innym tempie, jak w dzwonie czy na strunie fortepianu. */
  private additive(t: number) {
    const p = this.p,
      table = PARTIALS[p.set],
      n = Math.max(
        1,
        Math.min(table.length, Math.round(p.aN * (this.en.thrift < 1 ? 0.35 + this.en.thrift * 0.6 : 1)))
      ),
      tilt = (i: number, morph: number) => table[i][1] * (i + 1) ** -(p.aT * 1.3 - (morph - 0.5) * 1.4);
    let norm = 0;
    for (let i = 0; i < n; i++) norm += tilt(i, 0.5) ** 2;
    const k = 0.62 / Math.sqrt(norm);
    for (let i = 0; i < n; i++) {
      const r = table[i][0],
        ratio = r * (1 + p.aS * 0.012 * (r * r - 1) * 0.12),
        env = this.G(p.aD > 0 ? 0 : 1),
        lvl = this.G(0);
      if (440 * ratio * 2 ** (this.now.cents / 1200) > this.en.ac.sampleRate * 0.45) continue;
      this.osc('sine', ratio, 0, t, env);
      if (p.aB > 0.05 && i < 5) this.osc('sine', ratio, p.aB * (1 + i * 0.4), t, env);
      env.connect(lvl).connect(this.mix);
      this.upd.push((v, go) => go(lvl.gain, k * (p.aB > 0.05 && i < 5 ? 0.6 : 1) * tilt(i, v.morph), 0.04));
      if (p.aD > 0)
        this.hit.push((at) => {
          const g = env.gain;
          g.cancelScheduledValues(at);
          g.setTargetAtTime(1, at, Math.max(0.0012, p.a / 4));
          g.setTargetAtTime(0, at + 0.006 + p.a, Math.max(0.02, (p.d * 1.4) / (1 + p.aD * (r - table[0][0]) * 0.55)));
        });
    }
  }
  /** Dwa modulatory i do dwóch nośnych. Głębokość ma własną obwiednię: stąd metaliczny atak i łagodny ogon. */
  private operators(t: number) {
    const p = this.p;
    const c1 = this.osc('sine', 1, 0, t, this.mix, 0.8);
    const m1 = this.osc('sine', p.fmR, 0, t, this.fmEnv);
    this.fmEnv.connect(this.fm).connect(c1.frequency);
    if (p.fm2I > 0.005) {
      const env2 = this.G(1),
        g2 = this.G(0),
        m2 = this.osc('sine', p.fm2R, 0, t, env2);
      void m2;
      env2.connect(g2);
      this.upd.push((v, go) => go(g2.gain, p.fm2I * (0.4 + 1.2 * v.morph) * 440 * p.fm2R, 0.03));
      if (p.alg === 1) g2.connect(m1.frequency);
      else if (p.alg === 2) {
        const c2 = this.osc('sine', p.c2R, 3, t, this.mix, 0.55);
        g2.connect(c2.frequency);
      } else g2.connect(c1.frequency);
      this.modEnv(env2.gain, 0.6);
    }
    this.modEnv(this.fmEnv.gain, 1);
  }
  private modEnv(g: AudioParam, time: number) {
    const p = this.p;
    if (p.fmE < 0.01) return;
    const floor = 1 - p.fmE * (1 - p.ms);
    this.hit.push((at) => {
      g.cancelScheduledValues(at);
      if (p.ma > 0.02) g.setTargetAtTime(floor * 0.3, at, 0.002);
      g.setTargetAtTime(1, at + 0.001, Math.max(0.001, p.ma / 3));
      g.setTargetAtTime(floor, at + p.ma + 0.004, Math.max(0.01, (p.md * time) / 3));
    });
  }
  /** AM i modulacja pierścieniowa: mnożenie sygnałów daje sumy i różnice częstotliwości. */
  private ring(t: number) {
    const p = this.p,
      mult = this.G(p.rmM === 'ring' ? 1 - p.rmD : 1 - p.rmD * 0.5),
      depth = this.G(0);
    this.osc('sine', p.rmR, 0, t, depth);
    depth.connect(mult.gain);
    this.upd.push((v, go) => go(depth.gain, p.rmD * (p.rmM === 'ring' ? 1.25 : 0.5) * (0.5 + v.morph), 0.03));
    this.subtractive(t, mult);
    mult.connect(this.mix);
  }
  /** Cztery klatki tablicy fal grają naraz, a pozycja przenika między nimi z szybkością audio. */
  private waves(t: number) {
    const p = this.p,
      ac = this.en.ac,
      frames = this.en.table(p.wt),
      pos = (this.posIn = ac.createConstantSource());
    this.add(pos, t);
    const n = Math.max(1, Math.round(p.uni * this.en.thrift) > 1 ? 2 : 1);
    frames.forEach((w, i) => {
      const g = this.G(0),
        sh = ac.createWaveShaper();
      sh.curve = FRAME_CURVES[i];
      pos.connect(sh).connect(g.gain);
      for (let k = 0; k < n; k++) this.osc(w, 1, n > 1 ? (k ? p.spr : -p.spr) * 0.6 : 0, t, g, n > 1 ? 0.72 : 1);
      g.connect(this.mix);
    });
    if (p.l2 > 0.005) this.osc(p.o2, 1, p.s2 * 100 + p.d2, t, this.mix, p.l2 * WAVE_LEVEL[p.o2]);
    this.upd.push((v, go) => go(pos.offset, v.pos * 2 - 1, 0.03));
  }
  private string(t: number) {
    const p = this.p,
      ac = this.en.ac;
    let cur: { s: AudioBufferSourceNode; g: GainNode } | null = null;
    this.cost += 1;
    this.hit.push((at) => {
      const v = this.now,
        str = this.en.string(v.cents / 100 + 69, p, v.morph),
        s = ac.createBufferSource(),
        g = this.G(0.95);
      s.buffer = str.b;
      if (s.detune) {
        s.detune.value = str.cents;
        this.pb.connect(s.detune);
        s.playbackRate.value = 2 ** (-str.rootCents / 1200);
      } else (s as AudioBufferSourceNode).playbackRate.value = 2 ** ((v.cents - str.rootCents + str.cents) / 1200);
      s.connect(g).connect(this.mix);
      s.start(at);
      if (cur) {
        cur.g.gain.setTargetAtTime(0, at, 0.006);
        cur.s.stop(at + 0.06);
        this.src = this.src.filter((x) => x !== cur!.s);
      }
      this.src.push(s);
      cur = { s, g };
    });
  }
  /** Sampel użytkownika. Gdy go brakuje (usunięty albo sesja z innego urządzenia), gra zwykły oscylator. */
  private sample(t: number) {
    const p = this.p,
      ac = this.en.ac,
      buf = this.en.sample(p);
    if (!buf) return this.subtractive(t);
    if (p.smM === 'grain') {
      this.grains = { next: t, buf, own: true };
      this.cost += 4;
      return;
    }
    const tune = (69 - p.smR) * 100 + p.smT * 100 + p.smC;
    let cur: { s: AudioBufferSourceNode; g: GainNode } | null = null;
    this.cost += 1;
    this.hit.push((at) => {
      const s = ac.createBufferSource(),
        g = this.G(0.9);
      s.buffer = buf;
      s.loop = p.smL;
      if (p.smK) {
        s.detune.value = tune;
        this.pb.connect(s.detune);
      } else s.detune.value = p.smT * 100 + p.smC;
      s.connect(g).connect(this.mix);
      // przy osi Y ustawionej na Barwę palec wybiera miejsce startu
      s.start(at, this.f.y === 'timbre' ? this.now.morph * buf.duration * 0.7 : 0);
      if (cur) {
        cur.g.gain.setTargetAtTime(0, at, 0.006);
        cur.s.stop(at + 0.06);
        this.src = this.src.filter((x) => x !== cur!.s);
      }
      this.src.push(s);
      cur = { s, g };
    });
  }
  private drum(t: number) {
    const p = this.p,
      ac = this.en.ac,
      tone = this.G(0.9),
      drop = ac.createConstantSource();
    drop.offset.value = 0;
    this.add(drop, t);
    const o = this.osc(p.o1, 1, 0, t, tone);
    drop.connect(o.detune);
    tone.connect(this.mix);
    if (p.l2 > 0.005) drop.connect(this.osc(p.o2, 1, p.s2 * 100, t, tone, p.l2).detune);
    this.hit.push((at) => {
      const d = drop.offset;
      d.cancelScheduledValues(at);
      d.setValueAtTime(p.pD * 1200, at);
      d.setTargetAtTime(0, at, Math.max(0.003, p.pT / 2));
    });
    if (p.pM > 0.01) {
      // sześć nieharmonicznych prostokątów jak w analogowych automatach perkusyjnych
      const hp = ac.createBiquadFilter(),
        g = this.G(p.pM * 0.3);
      hp.type = 'highpass';
      hp.frequency.value = 2600;
      for (const r of [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523]) this.osc('square', r * 1.7, 0, t, hp, 0.5);
      hp.connect(g).connect(this.mix);
    }
    if (p.pN > 0.005) {
      const n = ac.createBufferSource(),
        bp = ac.createBiquadFilter(),
        g = this.G(0);
      n.buffer = this.en.noiseOf(p.nk);
      n.loop = true;
      n.start(t, Math.random() * 2);
      this.src.push(n);
      bp.type = 'bandpass';
      bp.frequency.value = p.pC;
      bp.Q.value = 0.9;
      n.connect(bp).connect(g).connect(this.mix);
      this.hit.push((at) => {
        g.gain.cancelScheduledValues(at);
        g.gain.setTargetAtTime(p.pN * 2.2 * (0.5 + this.now.morph), at, 0.0008);
        g.gain.setTargetAtTime(0, at + 0.004, Math.max(0.006, p.md / 3));
      });
    }
  }
  /** Szum przez rezonatory strojone do granej nuty. */
  private noiseLayer(t: number, level: (v: VoiceParams) => number, main = false) {
    const p = this.p,
      ac = this.en.ac,
      n = ac.createBufferSource();
    n.buffer = this.en.noiseOf(p.nk);
    n.loop = true;
    n.start(t, Math.random() * 2);
    this.src.push(n);
    const out = this.G(0);
    (main ? [1, 2.01] : [1]).forEach((r, i) => {
      const b = ac.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = 440 * r;
      b.Q.value = p.nQ;
      this.pb.connect(b.detune);
      n.connect(b);
      if (main) b.connect(this.G(((1 - p.nR) * (i ? 0.35 : 1) * Math.sqrt(Math.max(1, p.nQ))) / 2.2)).connect(out);
      else b.connect(out);
    });
    if (main && p.nR > 0.01) n.connect(this.G(p.nR * 0.22)).connect(out);
    out.connect(this.mix);
    this.upd.push((v, go) => go(out.gain, level(v), 0.04));
    this.cost += 1;
  }
  /** Macierz modulacji: źródła o szybkości audio trafiają kablem do parametru, gesty liczy params(). */
  private matrix(t: number) {
    const p = this.p,
      ac = this.en.ac;
    let env: ConstantSourceNode | null = null;
    for (const [src, dst, amt] of p.mx) {
      if (!amt || (src !== 'env' && src !== 'lfo' && src !== 'lfo2')) continue;
      const scale: Record<string, [number, AudioParam[]]> = {
        pitch: [2400, [this.pb.gain]],
        cut: [4800, this.filters.map((f) => f.detune)],
        res: [14, this.filters.map((f) => f.Q)],
        amp: [0.5, [this.trem.gain]],
        pan: [1, [this.pan.pan]],
        fm: [440 * p.fmR * 3, [this.fm.gain]],
        pos: [2, this.posIn ? [this.posIn.offset] : []]
      };
      const [k, to] = scale[dst],
        g = this.G(amt * k);
      if (src === 'env') {
        if (!env) {
          const e = (env = ac.createConstantSource());
          e.offset.value = 0;
          this.add(e, t);
          this.hit.push((at) => {
            const o = e.offset;
            o.cancelScheduledValues(at);
            o.setTargetAtTime(1, at, Math.max(0.001, p.ma / 3));
            o.setTargetAtTime(p.ms, at + p.ma + 0.002, Math.max(0.008, p.md / 3));
          });
        }
        env.connect(g);
      } else (src === 'lfo' ? this.ch.lfo : this.ch.lfo2).connect(g);
      if (dst === 'pitch') g.connect(this.pb);
      else for (const a of to) g.connect(a);
      this.wires.push([src === 'lfo' ? this.ch.lfo : src === 'lfo2' ? this.ch.lfo2 : null, g]);
    }
  }
  private wires: [AudioNode | null, GainNode][] = [];

  private params(m: Mapped): VoiceParams {
    const p = this.p,
      f = this.f,
      L = this.L,
      on = (k: string) => f.y === k;
    const v: VoiceParams = {
      cents: m.cents + (p.shift - (this.first.shift ?? 0)) * 1200 + L.trans * 100,
      gain: m.gain * p.gain * L.gain,
      cut: m.cut + L.cut,
      fm: p.fmI * (on('timbre') ? 0.1 + 2.2 * m.yRaw : 1) + m.sw * f.swirl * 0.6 * (0.3 + p.fmI) + (m.fm ?? 0),
      noise: p.noise * (on('timbre') ? 0.4 + m.yRaw : 1) * (0.6 + m.sp),
      vib: p.vibD * (on('vibrato') ? 0.2 + 4 * m.yRaw : 1) + m.vib,
      pan: m.pan + L.pan,
      pos: p.pos + (on('timbre') ? (m.yRaw - 0.5) * 0.9 : 0) + m.sw * f.swirl * 0.25,
      res: m.res ?? 0,
      morph: m.morph
    };
    v.gain *= clamp(2 ** ((-(v.cents / 100 + 9) / 12) * 0.2), 0.45, 1.5); // wysokie tony nie kłują w uszy
    for (const [src, dst, a] of p.mx) {
      const s = { y: m.yRaw, speed: m.sp, swirl: m.sw, press: m.press, key: (m.midi - 60) / 24, rand: this.rand };
      if (!(src in s)) continue;
      const x = a * s[src as keyof typeof s];
      if (dst === 'pitch') v.cents += x * 1200;
      else if (dst === 'cut') v.cut += x * 4;
      else if (dst === 'res') v.res += x * 14;
      else if (dst === 'amp') v.gain *= clamp(1 + x, 0, 2);
      else if (dst === 'pan') v.pan += x;
      else if (dst === 'fm') v.fm += x * 3;
      else v.pos += x;
    }
    v.pan = clamp(v.pan, -1, 1);
    v.pos = clamp(v.pos);
    v.fm = clamp(v.fm, 0, 12);
    return v;
  }
  set(m: Mapped, t: number, now?: boolean) {
    const p = this.p,
      go = (a: AudioParam, v: number, tc: number) => {
        if (now) a.setValueAtTime(v, t);
        else {
          a.cancelScheduledValues(t);
          a.setTargetAtTime(v, t, tc);
        }
      };
    this.m = m;
    const v = (this.now = this.params(m));
    this.pitch.offset.cancelScheduledValues(t);
    this.pitch.offset.setTargetAtTime(v.cents, t, Math.max(0.004, this.f.glide / 3));
    go(this.amp.gain, v.gain, 0.018);
    for (const f of this.filters) {
      go(f.detune, v.cut * 1200, 0.025);
      if (v.res || m.res !== undefined) go(f.Q, Math.max(0.1, p.res + v.res), 0.05);
    }
    go(this.vib.gain, v.vib, 0.05);
    go(this.fm.gain, v.fm * 440 * p.fmR, 0.03);
    for (const u of this.upd) u(v, go, t);
    if (!this.dead) this.pan.pan.setTargetAtTime(v.pan, t, 0.03);
    if (p.body === 'vowel' && this.f.y === 'timbre') this.ch.vowel(p.vow + (m.yRaw - 0.5) * 3.2, t);
  }
  /** Zmiana suwaka podczas trzymania nuty: brzmienie idzie za nią od razu, bez ponownego uderzenia. */
  follow(L: Layer, t: number) {
    const p = this.p,
      q = full(L.patch);
    if (this.dead || L.inst !== this.L.inst || q.eng !== p.eng) return;
    const was = { cut: p.cut, fenv: p.fenv, res: p.res, s: p.s, ft: p.ft };
    let same = true;
    for (const k of LIVE)
      if (p[k] !== q[k]) {
        Object.assign(p, { [k]: q[k] });
        same = false;
      }
    for (const k of LIVE_LAYER)
      if (this.L[k] !== L[k]) {
        Object.assign(this.L, { [k]: L[k] });
        same = false;
      }
    if (same && was.ft === q.ft) return;
    p.ft = q.ft;
    this.filters.forEach((f, i) => {
      if (f.type !== p.ft) f.type = p.ft;
      if (was.res !== p.res) this.en.fx.to(f.Q, p.res * (this.filters.length > 1 && !i ? 0.6 : 1), 0.03);
      if (was.cut !== p.cut || was.fenv !== p.fenv)
        this.en.fx.to(f.frequency, p.fenv ? p.cut * 2 ** (p.fenv * p.fs) : p.cut, 0.03);
    });
    if (was.s !== p.s && !this.f.gate) this.en.fx.to(this.vca.gain, p.s, 0.05);
    this.set(this.m, t);
  }
  private env(t: number) {
    const p = this.p;
    if (!p.fenv) return;
    const d = p.fd || p.d,
      top = Math.min(20000, p.cut * 2 ** p.fenv);
    for (const { frequency: f } of this.filters) {
      f.cancelScheduledValues(t);
      f.setTargetAtTime(top, t, Math.max(0.004, p.fa / 3));
      f.setTargetAtTime(p.cut + (top - p.cut) * p.fs, t + Math.max(0.018, p.fa), Math.max(0.02, d / 2.5));
    }
  }
  private strike(t: number) {
    this.struck = t;
    for (const h of this.hit) h(t);
    this.env(t);
  }
  trigger(t: number) {
    // obwiednia ADSR na krzywych wykładniczych: brak skoków = brak trzasków
    const p = this.p,
      g = this.vca.gain,
      a = Math.max(0.005, p.a * this.L.att + this.f.att);
    g.setValueAtTime(0, t);
    g.setTargetAtTime(1, t, a / 3);
    g.setTargetAtTime(p.s, t + a * 1.4, Math.max(0.01, p.d / 3));
    this.strike(t);
  }
  /** Ponowne uderzenie trwającej nuty (granie przesunięciem palca). */
  again(t: number) {
    const p = this.p,
      g = this.vca.gain,
      a = Math.max(0.004, Math.min(0.08, p.a * this.L.att));
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0, t, 0.002);
    g.setTargetAtTime(1, t + 0.007, a / 3);
    g.setTargetAtTime(p.s, t + 0.007 + a * 1.4, Math.max(0.01, p.d / 3));
    this.strike(t + 0.006);
  }
  pulse(t: number, acc: number) {
    const g = this.vca.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(acc, t, 0.0018);
    g.setTargetAtTime(0, t + 0.014, Math.max(0.02, Math.min(this.p.d, 0.9) / 2.2));
    this.strike(t);
    this.hits++;
  }
  /** Ziarna: krótkie wycinki bufora planowane z wyprzedzeniem. */
  tick(until: number) {
    const gr = this.grains;
    if (!gr || (this.end && gr.next > this.end - 0.1)) return;
    const p = this.p,
      ac = this.en.ac,
      dens = p.gD * (this.en.thrift < 1 ? 0.65 : 1);
    if (gr.next < ac.currentTime - 0.05) gr.next = ac.currentTime;
    while (gr.next < until) {
      const at = gr.next,
        v = this.now,
        rate = gr.own
          ? (p.smK ? (69 - p.smR) * 100 + v.cents : 0) + p.smT * 100 + p.smC
          : v.cents + 1200 * Math.log2(440 / GRAIN_HZ),
        size = Math.min(p.gS * (0.7 + Math.random() * 0.6), gr.buf.duration * 0.5),
        s = ac.createBufferSource(),
        e = this.G(0),
        oct = Math.random() < p.gO ? (Math.random() < 0.6 ? 12 : Math.random() < 0.5 ? -12 : 7) : 0;
      s.buffer = gr.buf;
      s.playbackRate.value =
        2 ** ((rate + oct * 100 + (Math.random() - 0.5) * (gr.own ? 6 : 14) + v.vib * Math.sin(at * 32)) / 1200);
      const lvl = 1.5 / Math.sqrt(Math.max(1, dens * p.gS));
      e.gain.setValueAtTime(0, at);
      e.gain.linearRampToValueAtTime(lvl, at + size * 0.45);
      e.gain.linearRampToValueAtTime(0, at + size);
      const pan = ac.createStereoPanner();
      pan.pan.value = (Math.random() * 2 - 1) * p.wid;
      s.connect(e).connect(pan).connect(this.mix);
      // w samplu wysokość palca na ekranie to miejsce w nagraniu
      const where = clamp((gr.own ? this.m.yRaw : v.pos) + (Math.random() - 0.5) * p.gJ);
      const span = gr.own ? Math.max(0, gr.buf.duration - size * s.playbackRate.value) : gr.buf.duration - 1;
      s.start(at, where * span, size * 8);
      s.stop(at + size + 0.01);
      gr.next += (1 / dens) * (0.6 + Math.random() * 0.8);
    }
  }
  off(t: number) {
    if (this.dead) return;
    this.dead = true;
    const r = Math.max(0.03, this.p.r * this.L.rel + this.f.rel),
      g = this.vca.gain;
    if (!this.f.gate) {
      g.cancelScheduledValues(t);
      g.setTargetAtTime(0, t, r / 4);
    }
    // ogon poniżej progu słyszalności: na słabszym telefonie nuta zwalnia moc wcześniej
    this.kill(t + r * (this.en.thrift < 1 ? 1.6 : 2.2) + 0.1 + (this.f.gate ? Math.min(this.p.d, 0.9) * 3 : 0));
  }
  steal(t: number) {
    this.dead = true;
    const g = this.vca.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0, t, 0.012);
    this.kill(t + 0.1, true);
  }
  private kill(t: number, force?: boolean) {
    if (this.end && !force) return;
    this.end = t;
    for (const s of this.src) {
      try {
        s.stop(t);
      } catch {}
    }
    this.pitch.onended = () => {
      try {
        this.pan.disconnect();
        for (const f of this.filters) this.ch.lfoF.disconnect(f.detune);
        this.ch.lfoP.disconnect(this.pb);
        this.ch.vib.disconnect(this.vib);
        for (const [a, g] of this.wires) a?.disconnect(g);
      } catch {}
      this.en.voices.delete(this);
    };
  }
}

/**
 * Poziomy mocy. budget = suma kosztów głosów (unisono kosztuje więcej niż prosty sinus), thrift = oszczędność w głosie,
 * room = najdłuższy pogłos w sekundach, fine = filtry i strojenie liczone dla każdej próbki zamiast co 128.
 */
export const POWER = {
  mini: { budget: 22, thrift: 0.4, room: 1.1, fine: false },
  eco: { budget: 38, thrift: 0.55, room: 2, fine: false },
  mid: { budget: 60, thrift: 0.8, room: 5, fine: false },
  normal: { budget: 84, thrift: 1, room: 12, fine: false },
  max: { budget: 170, thrift: 1, room: 12, fine: true }
};
export type PowerLevel = keyof typeof POWER;

export class AudioEngine {
  ac: BaseAudioContext;
  fx: EffectsEngine;
  voices = new Set<Voice>();
  byId = new Map<string, Voice[]>();
  channels = new Map<string, Channel>();
  bus: GainNode;
  tanh: Float32Array<ArrayBuffer>;
  /** Oszczędzanie: mniejsze unisono, mniej składowych i ziaren. */
  thrift = 1;
  private budget = POWER.normal.budget;
  /** Parametry filtrów i strojenia co 128 próbek: ten sam dźwięk za ułamek mocy. */
  fine = false;
  private laneLevel = new Map<string, number>();
  private noises = new Map<NoiseKind, AudioBuffer>();
  private tables = new Map<Wavetable, PeriodicWave[]>();
  private grainBufs = new Map<GrainSource, AudioBuffer>();
  private strings = new Map<string, { b: AudioBuffer; cents: number; rootCents: number }>();

  constructor(ac: BaseAudioContext) {
    this.ac = ac;
    this.tanh = new Float32Array(1025);
    for (let i = 0; i < 1025; i++) this.tanh[i] = Math.tanh((i / 512 - 1) * 2.4);
    this.fx = new EffectsEngine(ac);
    this.bus = ac.createGain();
    this.bus.gain.value = 0.5;
    this.bus.connect(this.fx.input);
  }
  noiseOf(k: NoiseKind) {
    let b = this.noises.get(k);
    if (!b) this.noises.set(k, (b = noiseBuffer(this.ac, k)));
    return b;
  }
  table(k: Wavetable) {
    let t = this.tables.get(k);
    if (!t) this.tables.set(k, (t = wavetable(this.ac, k)));
    return t;
  }
  private cuts = new Map<string, AudioBuffer>();
  sample(p: Patch): AudioBuffer | null {
    const s = SAMPLES.map.get(p.smp);
    if (!s) return null;
    const key = [p.smp, p.smS.toFixed(4), p.smE.toFixed(4), p.smL, p.smV].join();
    let b = this.cuts.get(key);
    if (!b) {
      const d = cutSample(s, p);
      b = this.ac.createBuffer(1, d.length, s.sr);
      b.copyToChannel(d as Float32Array<ArrayBuffer>, 0);
      if (this.cuts.size > 24) this.cuts.delete(this.cuts.keys().next().value!);
      this.cuts.set(key, b);
    }
    return b;
  }
  grain(k: GrainSource) {
    let b = this.grainBufs.get(k);
    if (!b) this.grainBufs.set(k, (b = grainBuffer(this.ac, k)));
    return b;
  }
  string(midi: number, p: Patch, morph: number) {
    const root = Math.round(midi / 3) * 3,
      bright = Math.round(clamp(p.sB + (morph - 0.5) * 0.5) * 8) / 8,
      key = [root, bright, p.sD.toFixed(2), p.sP.toFixed(2)].join();
    let s = this.strings.get(key);
    if (!s) {
      const hz = 440 * 2 ** ((root - 69) / 12);
      s = { ...stringBuffer(this.ac, hz, bright, p.sD, p.sP), rootCents: (root - 69) * 100 };
      if (this.strings.size > 48) this.strings.delete(this.strings.keys().next().value!);
      this.strings.set(key, s);
    }
    return s;
  }
  power(p: PowerLevel) {
    const l = POWER[p];
    this.budget = l.budget;
    this.thrift = l.thrift;
    this.fine = l.fine;
    this.fx.limitRoom(l.room);
    this.trim(this.ac.currentTime, []);
  }
  channel(key: string) {
    let c = this.channels.get(key);
    if (!c) {
      this.channels.set(key, (c = new Channel(this)));
      const l = this.laneLevel.get(key.split('#')[0]);
      if (l !== undefined) c.level.gain.value = l;
    }
    return c;
  }
  /** Poziom całej ścieżki (wszystkich jej warstw). */
  laneGain(lane: string, v: number) {
    this.laneLevel.set(lane, v);
    for (const [k, c] of this.channels) if (k.split('#')[0] === lane) c.gain(v);
  }
  dropChannels(test: (lane: string) => boolean) {
    for (const [k, c] of this.channels) {
      const lane = k.split('#')[0];
      if (lane === 'live' || !test(lane)) continue;
      c.drop(9);
      this.channels.delete(k);
      this.laneLevel.delete(lane);
    }
  }
  apply(s: { layers: Layer[]; fx: Fx; bpm: number; master: number; sound: boolean }) {
    const to = this.fx.to.bind(this.fx);
    this.fx.apply(s.fx, s.bpm);
    to(this.fx.n.master.gain, s.master ** 1.5 * 1.5);
    s.layers.forEach((l, i) => {
      for (const lane of ['live', 'preview', ...this.followers])
        this.channels.get(`${lane}#${i}`)?.apply({ ...l.patch });
    });
    for (const v of this.voices) if (v.slot >= 0 && s.layers[v.slot]) v.follow(s.layers[v.slot], this.ac.currentTime);
    to(this.fx.mute.gain, s.sound && !this.hushed ? 1 : 0, 0.02);
  }
  private level() {
    const live = [...this.voices].filter((v) => !v.dead),
      notes = new Set(live.map((v) => v.m)).size,
      layers = live.length / Math.max(1, notes);
    this.fx.to(this.bus.gain, 0.52 / Math.sqrt(Math.max(1, notes)) / Math.max(1, layers) ** 0.35, 0.05);
  }
  /** Cisza na czas nagrywania mikrofonem: dźwięk aplikacji nie wraca do sampla. */
  private hushed = false;
  hush(on: boolean) {
    this.hushed = on;
    this.fx.to(this.fx.mute.gain, 0, 0.02);
  }
  time(t?: number) {
    return Math.max(t || 0, this.ac.currentTime);
  }
  /** Ścieżki kontrolerów ruchu, które grają bieżącym brzmieniem. */
  private followers = new Set<string>();
  on(id: string, pr: Program, m: Mapped, t?: number, lane = 'live', finger = 0, follow = false) {
    if (follow) this.followers.add(lane);
    else this.followers.delete(lane);
    const at = this.time(t);
    this.off(id, at);
    const f = perfOf(pr),
      layers = layersOf(pr),
      made: Voice[] = [];
    layers.forEach((L, i) => {
      if (L.mute || L.gain < 0.005 || !zoneHit(L, m.x, m.yRaw, finger)) return;
      const ch = this.channel(`${lane}#${i}`),
        p = full(L.patch);
      ch.apply(p);
      const l = ch.last,
        from = f.glide > 0.03 && l && l.off && at - l.off < 1.2 ? l.cents : undefined,
        v = new Voice(
          this,
          ch,
          L,
          f,
          full(pr.patch),
          m,
          at,
          from,
          follow || lane === 'live' || lane === 'preview' ? i : -1
        );
      this.voices.add(v);
      made.push(v);
      ch.last = { cents: m.cents + (p.shift - full(pr.patch).shift) * 1200 + L.trans * 100 };
    });
    if (made.length) this.byId.set(id, made);
    this.trim(at, made);
    this.level();
  }
  private trim(t: number, keep: Voice[]) {
    let sum = 0;
    for (const v of this.voices) sum += v.cost;
    const old = [...this.voices]
      .filter((v) => !keep.includes(v))
      .sort((a, b) => Number(b.dead) - Number(a.dead) || a.born - b.born);
    for (const v of old) {
      if (sum <= this.budget) break;
      sum -= v.cost;
      v.steal(t);
      this.voices.delete(v);
    }
  }
  move(id: string, m: Mapped, t?: number) {
    const at = this.time(t);
    for (const v of this.byId.get(id) || []) {
      v.set(m, at);
      if (v.ch.last) v.ch.last.cents = m.cents;
      const key = Math.round(m.midi);
      if (v.f.strum && !v.f.gate && key !== v.key && at - v.struck > 0.05) v.again(at);
      v.key = key;
    }
  }
  off(id: string, t?: number) {
    const vs = this.byId.get(id);
    if (!vs) return;
    this.byId.delete(id);
    for (const v of vs) {
      if (v.f.gate && !v.hits)
        v.wait = true; // krótkie stuknięcie w Rhythm doczeka najbliższego kroku
      else v.off(this.time(t));
      if (v.ch.last) v.ch.last.off = this.time(t);
    }
    this.level();
  }
  allOff() {
    for (const id of [...this.byId.keys()]) this.off(id);
    for (const v of this.voices) if (!v.dead) v.off(this.ac.currentTime);
  }
  /** Wołane co kilkadziesiąt milisekund: planuje ziarna syntezy granularnej. */
  tick(ahead = 0.1) {
    for (const v of this.voices) v.tick(this.ac.currentTime + ahead);
  }

  // Tryb Rhythm: Y wybiera gęstość pulsów, transport daje siatkę szesnastek.
  step(i: number, t: number) {
    let beat = 0;
    const fired: Voice[] = [];
    for (const v of this.voices) {
      if (!v.f.gate || v.dead) continue;
      const y = v.m.yRaw,
        k = ((i % 8) + 8) % 8;
      const hit =
        v.wait || (y < 0.28 ? k % 4 === 0 : y < 0.55 ? k % 2 === 0 : y < 0.8 ? k === 0 || k === 3 || k === 6 : true);
      beat = Math.max(beat, v.f.beat);
      if (hit) {
        v.pulse(t, k === 0 ? 1 : k % 2 ? 0.62 : 0.8);
        fired.push(v);
        if (v.wait) v.off(t + 0.05);
      }
    }
    if (beat) {
      const k = ((i % 16) + 16) % 16;
      if (k % 4 === 0) this.kick(t, beat);
      if (k === 4 || k === 12) this.hiss(t, beat * 0.5, 1700, 0.09);
      if (k % 2 === 0 && k % 4) this.hiss(t, beat * 0.3, 8000, 0.03);
    }
    return fired;
  }
  private kick(t: number, l: number) {
    const ac = this.ac,
      o = ac.createOscillator(),
      g = ac.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.09);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(l * 0.7, t + 0.003);
    g.gain.setTargetAtTime(0, t + 0.03, 0.07);
    o.connect(g).connect(this.fx.sum);
    o.start(t);
    o.stop(t + 0.6);
  }
  private hiss(t: number, l: number, hz: number, d: number) {
    const ac = this.ac,
      n = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    n.buffer = this.noiseOf('white');
    f.type = hz > 4000 ? 'highpass' : 'bandpass';
    f.frequency.value = hz;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(l, t + 0.002);
    g.gain.setTargetAtTime(0, t + 0.004, d);
    n.connect(f).connect(g).connect(this.fx.n.dry);
    n.start(t, Math.random());
    n.stop(t + d * 8);
  }
  click(t: number, strong: boolean) {
    // metronom omija efekty i nagranie
    const ac = this.ac,
      o = ac.createOscillator(),
      g = ac.createGain();
    o.frequency.value = strong ? 1600 : 1050;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.001);
    g.gain.setTargetAtTime(0, t + 0.004, 0.012);
    o.connect(g).connect(this.fx.mute);
    o.start(t);
    o.stop(t + 0.12);
  }
}
