import type { Wave } from '../engine/types.ts';

// Opis suwaków. Nowy parametr silnika wystarczy dopisać tutaj.

export interface SliderSpec {
  path: string;
  label: string;
  min: number;
  max: number;
  format: (v: number) => string;
  /** Skala wykładnicza, dla czasu i częstotliwości. */
  exp?: boolean;
}

const pct = (v: number) => Math.round(v * 100) + '%';
const sec = (v: number) => (v < 1 ? Math.round(v * 1000) + ' ms' : v.toFixed(1) + ' s');
const hz = (v: number) => (v < 1000 ? Math.round(v) + ' Hz' : (v / 1000).toFixed(1) + ' kHz');
const one = (v: number) => v.toFixed(1);
const oct = (v: number) => one(v) + ' okt.';
const cents = (v: number) => Math.round(v) + ' c';
const int = (v: number) => String(Math.round(v));
const s = (
  path: string,
  label: string,
  min: number,
  max: number,
  format: (v: number) => string,
  exp = false
): SliderSpec => ({ path, label, min, max, format, exp });

export const WAVES: [Wave, string][] = [
  ['sine', 'Sinus'],
  ['triangle', 'Trójkąt'],
  ['sawtooth', 'Piła'],
  ['square', 'Prostokąt']
];
export const DELAY_RHYTHM: [number, string][] = [
  [0.25, '1/16'],
  [0.5, '1/8'],
  [0.75, '1/8 z kropką'],
  [1, '1/4'],
  [1.5, '1/4 z kropką'],
  [2, '1/2']
];
export const OSCILLATORS = [
  s('patch.l1', 'Oscylator 1', 0, 1, pct),
  s('patch.l2', 'Oscylator 2', 0, 1, pct),
  s('patch.l3', 'Oscylator 3', 0, 1, pct),
  s('patch.noise', 'Szum', 0, 1, pct),
  s('patch.d2', 'Rozstrojenie', 0, 40, cents),
  s('patch.fmI', 'Głębokość FM', 0, 3, one),
  s('patch.fmR', 'Proporcja FM', 0.25, 8, (v) => v.toFixed(2))
];
export const ENVELOPE = [
  s('patch.a', 'Atak', 0.005, 3, sec, true),
  s('patch.d', 'Opadanie', 0.02, 3, sec, true),
  s('patch.s', 'Podtrzymanie', 0, 1, pct),
  s('patch.r', 'Wybrzmiewanie', 0.04, 5, sec, true)
];
export const FILTER = [
  s('patch.cut', 'Filtr głosu', 80, 9000, hz, true),
  s('patch.res', 'Rezonans', 0.1, 18, one),
  s('patch.fenv', 'Obwiednia filtra', 0, 4, oct)
];
export const MODULATION = [
  s('patch.glide', 'Portamento', 0.004, 1, sec, true),
  s('patch.vibD', 'Vibrato', 0, 100, cents),
  s('patch.vibR', 'Tempo vibrata', 0.5, 12, (v) => one(v) + ' Hz'),
  s('patch.lfoR', 'Tempo LFO', 0.05, 16, (v) => v.toFixed(2) + ' Hz', true),
  s('patch.lfoF', 'LFO na filtr', 0, 3, oct),
  s('patch.lfoA', 'LFO na głośność', 0, 1, pct),
  s('patch.lfoP', 'LFO na wysokość', 0, 200, cents)
];
export const GESTURES = [
  s('patch.dyn', 'Prędkość → dynamika', 0, 1, pct),
  s('patch.swirl', 'Kółka → modulacja', 0, 2, pct),
  s('patch.snap', 'Przyciąganie do skali', 0, 1, pct)
];
export const REVERB = [s('fx.rev', 'Pogłos', 0, 1, pct), s('fx.revT', 'Długość pogłosu', 0.4, 7, sec)];
export const DELAY = [s('fx.delay', 'Delay', 0, 1, pct), s('fx.delFb', 'Powtórzenia delaya', 0, 0.9, pct)];
export const ECHO = [
  s('fx.echo', 'Echo', 0, 1, pct),
  s('fx.echoT', 'Czas echa', 0.08, 1.2, sec),
  s('fx.echoFb', 'Powtórzenia echa', 0, 0.75, pct)
];
export const COLOR = [
  s('fx.chorus', 'Chorus', 0, 1, pct),
  s('fx.drive', 'Przester', 0, 1, pct),
  s('fx.lp', 'Dolnoprzepustowy', 200, 18000, hz, true),
  s('fx.hp', 'Górnoprzepustowy', 20, 2500, hz, true)
];
export const VOLUME = [s('master', 'Głośność', 0, 1, pct)];
export const TEMPO = [s('bpm', 'BPM', 50, 180, int)];
export const VISUALS = [
  s('vis.size', 'Wielkość smug', 0.3, 3, one),
  s('vis.life', 'Czas zanikania', 0.6, 9, sec),
  s('vis.flow', 'Siła ruchu', 0, 4, one),
  s('vis.curl', 'Wiry', 0, 45, int),
  s('vis.buoy', 'Unoszenie', -2, 2, one),
  s('vis.pull', 'Przyciąganie', 0, 4, one),
  s('vis.wave', 'Fale', 0, 3, one),
  s('vis.disp', 'Rozszczepienie barw', 0, 2, one),
  s('vis.part', 'Cząsteczki', 0, 1.5, one),
  s('vis.bloom', 'Poświata', 0, 1.6, one),
  s('vis.stars', 'Gwiazdy', 0, 1, pct),
  s('vis.grid', 'Siatka', 0, 1, pct),
  s('vis.ink', 'Kontury', 0, 1, pct),
  s('vis.metal', 'Metal', 0, 1, pct)
];
