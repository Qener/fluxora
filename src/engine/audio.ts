import type { Mapped, Patch, Program, AppState, Wave } from './types.ts';
import { EffectsEngine } from './effects.ts';
// Audio Engine: polifoniczny syntezator. Jeden gest = jeden głos.
// Wysokość jest liczona w centach na jednym ConstantSource i podana do wszystkich oscylatorów,
// dlatego portamento jest równe muzycznie, a vibrato i LFO po prostu się do niego dodają.

const MAX_VOICES = 18;
/** Wyrównanie głośności kształtów fali. */
const WAVE_LEVEL: Record<Wave, number> = { sine: 0.85, triangle: 0.95, sawtooth: 0.5, square: 0.42 };

// Kanał = jedna ścieżka instrumentu: własne LFO, vibrato, tremolo i poziom.
// Dzięki temu każdą ścieżkę sesji można po nagraniu przełączyć na inne brzmienie.
class Channel {
  en: AudioEngine;
  last: { cents: number; off?: number } | null = null;
  vib: OscillatorNode;
  lfo: OscillatorNode;
  lfoF: GainNode;
  lfoP: GainNode;
  lfoA: GainNode;
  bus: GainNode;
  level: GainNode;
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
    this.last = null;
    this.vib = O(5.2);
    this.lfo = O(0.4);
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
    this.bus.connect(this.level).connect(en.bus);
  }
  apply(p: Patch) {
    if (this.patch === p) return;
    this.patch = p;
    const to = this.en.fx.to.bind(this.en.fx);
    to(this.vib.frequency, p.vibR);
    to(this.lfo.frequency, p.lfoR);
    if (this.lfo.type !== p.lfoT) this.lfo.type = p.lfoT;
    to(this.lfoF.gain, p.lfoF * 1200);
    to(this.lfoP.gain, p.lfoP);
    to(this.lfoA.gain, p.lfoA * 0.5);
    to(this.bus.gain, 1 - p.lfoA * 0.5);
  }
  gain(v: number) {
    this.en.fx.to(this.level.gain, v, 0.02);
  }
  drop(sec: number) {
    const t = this.en.ac.currentTime + sec;
    this.vib.onended = () => this.level.disconnect();
    this.vib.stop(t);
    this.lfo.stop(t);
  }
}

class Voice {
  p: Patch;
  en: AudioEngine;
  ch: Channel;
  m: Mapped;
  born: number;
  hits = 0;
  dead = false;
  wait = false;
  private end = 0;
  private src: AudioScheduledSourceNode[] = [];
  private pitch: ConstantSourceNode;
  private pb: GainNode;
  private vib: GainNode;
  private f: BiquadFilterNode;
  private fm: GainNode;
  private lv: [AudioParam, number, number][] = [];
  private ng?: GainNode;
  private vca: GainNode;
  private amp: GainNode;
  private pan: StereoPannerNode;

  constructor(en: AudioEngine, ch: Channel, pr: Program, m: Mapped, t: number, from: number | undefined) {
    const ac = en.ac,
      p = (this.p = pr.patch);
    this.en = en;
    this.ch = ch;
    this.hits = 0;
    this.src = [];
    this.born = t;
    this.m = m;
    const G = (v: number) => {
      const g = ac.createGain();
      g.gain.value = v;
      return g;
    };
    this.pitch = ac.createConstantSource();
    this.pitch.offset.value = from ?? m.cents;
    this.add(this.pitch, t);
    const pb = (this.pb = G(1));
    this.pitch.connect(pb);
    this.vib = G(m.vib);
    ch.vib.connect(this.vib).connect(pb);
    ch.lfoP.connect(pb);

    this.f = ac.createBiquadFilter();
    this.f.type = 'lowpass';
    this.f.Q.value = p.res;
    this.f.frequency.value = p.cut;
    this.f.detune.value = m.cut * 1200;
    const kt = G(p.track);
    this.pitch.connect(kt).connect(this.f.detune);
    ch.lfoF.connect(this.f.detune);

    this.fm = G(0);
    if (p.fmI > 0 || p.swirl > 0.9) {
      const o = this.osc('sine', 440 * p.fmR, 0, pb, t);
      o.connect(this.fm);
    }
    this.lv = [];
    const layers: [Wave, number, number, number][] = [
      [p.o1, p.l1, 0, 0],
      [p.o2, p.l2, p.s2, p.d2],
      [p.o3, p.l3, p.s3, p.d3]
    ];
    layers.forEach(([type, level, s, d], i) => {
      if (level < 0.005) return;
      const os = this.osc(type, 440, s * 100 + d + (Math.random() - 0.5) * 3, pb, t),
        g = G(0);
      this.fm.connect(os.frequency);
      os.connect(g).connect(this.f);
      this.lv.push([g.gain, level * WAVE_LEVEL[type], i]);
    });
    if (p.noise > 0.005) {
      const n = ac.createBufferSource();
      n.buffer = en.noise;
      n.loop = true;
      n.start(t, Math.random());
      this.src.push(n);
      const b = ac.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = 440;
      b.Q.value = 5;
      pb.connect(b.detune);
      this.ng = G(0);
      n.connect(b).connect(this.ng).connect(this.f);
    }
    this.vca = G(0);
    this.amp = G(m.gain);
    this.pan = ac.createStereoPanner();
    this.pan.pan.value = m.pan;
    this.f.connect(this.vca).connect(this.amp).connect(this.pan).connect(ch.bus);
    this.set(m, t, true);
    if (!p.gate) this.trigger(t);
  }
  add(n: AudioScheduledSourceNode, t: number) {
    n.start(t);
    this.src.push(n);
  }
  osc(type: OscillatorType, hz: number, det: number, pb: AudioNode, t: number) {
    const o = this.en.ac.createOscillator();
    o.type = type;
    o.frequency.value = hz;
    o.detune.value = det;
    pb.connect(o.detune);
    this.add(o, t);
    return o;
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
    this.pitch.offset.cancelScheduledValues(t);
    this.pitch.offset.setTargetAtTime(m.cents, t, Math.max(0.004, p.glide / 3));
    go(this.amp.gain, m.gain, 0.018);
    go(this.f.detune, m.cut * 1200, 0.025);
    go(this.vib.gain, m.vib, 0.05);
    go(this.fm.gain, m.fm * 440 * p.fmR, 0.03);
    if (this.ng) go(this.ng.gain, m.noise * 5, 0.04);
    for (const [g, l, i] of this.lv) go(g, l * (i ? 0.4 + 1.2 * m.morph : 1.2 - 0.4 * m.morph), 0.04);
    if (!this.dead) this.pan.pan.setTargetAtTime(m.pan, t, 0.03);
  }
  env(t: number) {
    const p = this.p,
      f = this.f.frequency;
    if (!p.fenv) return;
    f.cancelScheduledValues(t);
    f.setTargetAtTime(p.cut * 2 ** p.fenv, t, 0.004);
    f.setTargetAtTime(p.cut, t + 0.018, Math.max(0.02, p.d / 2.5));
  }
  trigger(t: number) {
    // obwiednia ADSR na krzywych wykładniczych: brak skoków = brak trzasków
    const p = this.p,
      g = this.vca.gain,
      a = Math.max(0.005, p.a);
    g.setValueAtTime(0, t);
    g.setTargetAtTime(1, t, a / 3);
    g.setTargetAtTime(p.s, t + a * 1.4, Math.max(0.01, p.d / 3));
    this.env(t);
  }
  pulse(t: number, acc: number) {
    const g = this.vca.gain;
    g.setTargetAtTime(acc, t, 0.0018);
    g.setTargetAtTime(0, t + 0.014, Math.max(0.02, this.p.d / 2.2));
    this.env(t);
    this.hits++;
  }
  off(t: number) {
    if (this.dead) return;
    this.dead = true;
    const r = Math.max(0.03, this.p.r),
      g = this.vca.gain;
    if (!this.p.gate) {
      g.cancelScheduledValues(t);
      g.setTargetAtTime(0, t, r / 4);
    }
    this.kill(t + r * 2.2 + 0.1 + (this.p.gate ? this.p.d * 3 : 0));
  }
  steal(t: number) {
    this.dead = true;
    const g = this.vca.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0, t, 0.012);
    this.kill(t + 0.1, true);
  }
  kill(t: number, force?: boolean) {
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
        this.ch.lfoF.disconnect(this.f.detune);
        this.ch.lfoP.disconnect(this.pb);
        this.ch.vib.disconnect(this.vib);
      } catch {}
      this.en.voices.delete(this);
    };
  }
}

export class AudioEngine {
  ac: BaseAudioContext;
  fx: EffectsEngine;
  voices = new Set<Voice>();
  byId = new Map<string, Voice>();
  channels = new Map<string, Channel>();
  bus: GainNode;
  noise: AudioBuffer;

  constructor(ac: BaseAudioContext) {
    this.ac = ac;
    this.fx = new EffectsEngine(ac);
    this.voices = new Set();
    this.byId = new Map();
    this.channels = new Map();
    const G = (v: number) => {
      const g = ac.createGain();
      g.gain.value = v;
      return g;
    };
    this.bus = G(0.5);
    this.bus.connect(this.fx.input);
    this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  channel(lane: string) {
    let c = this.channels.get(lane);
    if (!c) this.channels.set(lane, (c = new Channel(this)));
    return c;
  }
  dropChannels(test: (lane: string) => boolean) {
    for (const [k, c] of this.channels)
      if (k !== 'live' && test(k)) {
        c.drop(9);
        this.channels.delete(k);
      }
  }
  apply(s: AppState) {
    const p = s.patch,
      to = this.fx.to.bind(this.fx);
    this.fx.apply(s.fx, s.bpm);
    to(this.fx.n.master.gain, s.master ** 1.5 * 1.5);
    this.channel('live').apply({ ...p });
    to(this.fx.mute.gain, s.sound ? 1 : 0, 0.02);
  }
  level() {
    const n = [...this.voices].filter((v) => !v.dead).length;
    this.fx.to(this.bus.gain, 0.52 / Math.sqrt(Math.max(1, n)), 0.05);
  }
  time(t?: number) {
    return Math.max(t || 0, this.ac.currentTime);
  }
  on(id: string, pr: Program, m: Mapped, t?: number, lane = 'live') {
    t = this.time(t);
    this.off(id, t);
    const ch = this.channel(lane);
    ch.apply(pr.patch);
    const live = [...this.voices];
    if (live.length >= MAX_VOICES) (live.find((v) => v.dead) || live[0]).steal(t);
    const l = ch.last,
      from = pr.patch.glide > 0.03 && l && l.off && t - l.off < 1.2 ? l.cents : undefined;
    const v = new Voice(this, ch, pr, m, t, from);
    this.voices.add(v);
    this.byId.set(id, v);
    ch.last = { cents: m.cents };
    this.level();
  }
  move(id: string, m: Mapped, t?: number) {
    const v = this.byId.get(id);
    if (v) {
      v.set(m, this.time(t));
      if (v.ch.last) v.ch.last.cents = m.cents;
    }
  }
  off(id: string, t?: number) {
    const v = this.byId.get(id);
    if (!v) return;
    this.byId.delete(id);
    if (v.p.gate && !v.hits)
      v.wait = true; // krótkie stuknięcie w Rhythm doczeka najbliższego kroku
    else v.off(this.time(t));
    if (v.ch.last) v.ch.last.off = this.time(t);
    this.level();
  }
  allOff() {
    for (const id of [...this.byId.keys()]) this.off(id);
    for (const v of this.voices) if (!v.dead) v.off(this.ac.currentTime);
  }

  // Tryb Rhythm: Y wybiera gęstość pulsów, transport daje siatkę szesnastek.
  step(i: number, t: number) {
    let beat = 0;
    const fired = [];
    for (const v of this.voices) {
      if (!v.p.gate || v.dead) continue;
      const y = v.m.yRaw ?? 0.5,
        k = ((i % 8) + 8) % 8;
      const hit =
        v.wait || (y < 0.28 ? k % 4 === 0 : y < 0.55 ? k % 2 === 0 : y < 0.8 ? k === 0 || k === 3 || k === 6 : true);
      beat = Math.max(beat, v.p.beat);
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
  kick(t: number, l: number) {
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
  hiss(t: number, l: number, hz: number, d: number) {
    const ac = this.ac,
      n = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    n.buffer = this.noise;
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
