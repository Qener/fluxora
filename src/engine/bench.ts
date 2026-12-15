import { AudioEngine } from './audio.ts';
import type { Library } from './library/index.ts';
import { MappingEngine } from './mapping.ts';
import type { Program } from './types.ts';

// Pomiar mocy telefonu: ten sam silnik gra w pamięci wzorcowy, ciężki akord, bez dźwięku w głośniku.

const SECONDS = 0.7;
/** Jaką część rdzenia zajmuje wzorcowy akord. Liczy się najszybsza próba: pierwsza zwykle trafia na uśpiony procesor. */
export async function measure(lib: Library): Promise<number> {
  const set = lib.load('cztery', { tonal: { root: 9, scale: 'minor', oct: 3, octs: 2 }, bpm: 100 })!;
  const M = new MappingEngine();
  const pr = {
    name: '',
    patch: set.layers[0].patch,
    layers: set.layers,
    perf: set.perf,
    tonal: set.tonal,
    pal: []
  } as Program;
  let best = Infinity;
  const until = performance.now() + 1600;
  for (let k = 0; k < 3 && (k === 0 || performance.now() < until); k++) {
    const ac = new OfflineAudioContext(2, Math.round(44100 * SECONDS), 44100);
    const en = new AudioEngine(ac);
    en.fx.instant = true;
    en.power('normal');
    en.apply({ layers: set.layers, fx: set.fx, bpm: 100, master: 0.8, sound: true });
    for (let i = 0; i < 4; i++)
      en.on('b' + i, pr, M.map({ x: 0.15 + i * 0.2, y: 0.6, speed: 0.2 }, pr), 0.005, 'bench', i);
    en.tick(SECONDS);
    const t = performance.now();
    await ac.startRendering();
    best = Math.min(best, (performance.now() - t) / 1000 / SECONDS);
    await new Promise((ok) => setTimeout(ok, 60));
  }
  return best;
}

/** Przelicznik z pętli poniżej na wzorcowy akord, wyznaczony na komputerze, który wykonał oba pomiary. */
const REFERENCE = 1.53;
/** Szacunek w 30 ms, zanim będzie czas na pełny pomiar: zwykły filtr liczony w JavaScripcie. */
export function guess(): number {
  const d = new Float32Array(2048);
  for (let i = 0; i < d.length; i++) d[i] = Math.sin(i * 0.7);
  const run = () => {
    let a = 0;
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      const y = d[i] * 0.2 + a * 1.2 - b * 0.4;
      b = a;
      a = y;
    }
    return a;
  };
  let best = 0;
  let sink = 0;
  const end = performance.now() + 30;
  while (performance.now() < end) {
    const t = performance.now();
    for (let k = 0; k < 120; k++) sink += run();
    best = Math.max(best, (120 * d.length) / Math.max(0.01, performance.now() - t) / 1e5);
  }
  return sink === Infinity ? 1 : REFERENCE / best;
}
