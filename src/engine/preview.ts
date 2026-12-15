import { AudioEngine } from './audio.ts';
import { MappingEngine } from './mapping.ts';
import { Transport } from './transport.ts';
import type { Fx, Layer, Perf, Program, Tonal } from './types.ts';

// Odsłuch poza głównym silnikiem: krótka fraza renderowana do bufora.
// Nie dotyka ustawień, loopera ani toru nagrywania. Korzystają z niego pomoc, biblioteka i generator.

export interface PreviewSound {
  layers: Layer[];
  perf: Perf;
  fx: Fx;
  tonal: Tonal;
  bpm: number;
}
/** Nuta frazy: początek, długość, x, y oraz ruch w trakcie. */
export interface PhraseNote {
  t: number;
  d: number;
  x: number;
  y: number;
  dx?: number;
  dy?: number;
  speed?: number;
  swirl?: number;
}
export const PHRASES: Record<'short' | 'notes' | 'hold' | 'slide' | 'chord' | 'swirl', PhraseNote[]> = {
  short: [{ t: 0, d: 0.5, x: 0.4, y: 0.6 }],
  notes: [
    { t: 0, d: 0.35, x: 0.3, y: 0.6 },
    { t: 0.45, d: 0.35, x: 0.5, y: 0.6 },
    { t: 0.9, d: 0.8, x: 0.7, y: 0.6 }
  ],
  hold: [{ t: 0, d: 2, x: 0.4, y: 0.6 }],
  slide: [{ t: 0, d: 2, x: 0.25, y: 0.35, dx: 0.5, dy: 0.45, speed: 0.6 }],
  chord: [
    { t: 0, d: 1.6, x: 0.25, y: 0.6 },
    { t: 0.06, d: 1.55, x: 0.45, y: 0.6 },
    { t: 0.12, d: 1.5, x: 0.65, y: 0.6 }
  ],
  swirl: [{ t: 0, d: 2.2, x: 0.4, y: 0.55, speed: 0.5, swirl: 0.9 }]
};
export async function renderPhrase(s: PreviewSound, notes: PhraseNote[], tail = 1, sr = 44100): Promise<AudioBuffer> {
  const pre = 0.06;
  const total = pre + Math.max(...notes.map((n) => n.t + n.d)) + tail;
  const ac = new OfflineAudioContext(2, Math.ceil(total * sr), sr);
  const en = new AudioEngine(ac);
  en.fx.instant = true;
  en.power('max');
  en.fx.apply(s.fx, s.bpm);
  en.fx.n.master.gain.value = 0.8 ** 1.5 * 1.5;
  const M = new MappingEngine();
  const first = s.layers.find((l) => !l.mute) ?? s.layers[0];
  const pr: Program = { name: '', patch: first.patch, layers: s.layers, perf: s.perf, tonal: s.tonal, pal: [] };
  const tr = new Transport(() => ac.currentTime, s.bpm);
  tr.origin = pre;
  tr.resync();
  tr.onStep((i, t) => en.step(i, t));
  const at = (n: PhraseNote, t: number) => {
    const u = Math.min(1, Math.max(0, (t - n.t) / n.d));
    const moving = n.dx || n.dy || n.swirl ? 1 : 0;
    return M.map(
      { x: n.x + (n.dx ?? 0) * u, y: n.y + (n.dy ?? 0) * u, speed: (n.speed ?? 0) * moving, swirl: n.swirl ?? 0 },
      pr
    );
  };
  const on = new Set<number>();
  const done = new Set<number>();
  const pump = () => {
    const now = ac.currentTime + 0.05 - pre;
    notes.forEach((n, i) => {
      if (!on.has(i) && n.t <= now) {
        on.add(i);
        en.on('p' + i, pr, at(n, n.t), pre + n.t, 'pre', i);
      } else if (on.has(i) && !done.has(i)) {
        if (n.t + n.d <= now) {
          done.add(i);
          en.off('p' + i, pre + n.t + n.d);
        } else if (n.dx || n.dy || n.swirl) en.move('p' + i, at(n, now), pre + now);
      }
    });
    tr.tick();
    en.tick(0.1);
  };
  pump();
  const step = 0.04;
  for (let t = step; t < total - 0.05; t += step) ac.suspend(t).then(() => (pump(), ac.resume()));
  return ac.startRendering();
}
/** Szczyt i średni poziom najgłośniejszych 0,3 s. */
export function measure(b: AudioBuffer) {
  const l = b.getChannelData(0);
  const r = b.getChannelData(1);
  const w = Math.floor(b.sampleRate * 0.3);
  let peak = 0;
  let best = 0;
  let sum = 0;
  for (let i = 0; i < l.length; i++) {
    const e = (l[i] ** 2 + r[i] ** 2) / 2;
    sum += e;
    if (i >= w) sum -= (l[i - w] ** 2 + r[i - w] ** 2) / 2;
    peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
    best = Math.max(best, sum / w);
  }
  return { peak, rms: Math.sqrt(Math.max(0, best)) };
}
