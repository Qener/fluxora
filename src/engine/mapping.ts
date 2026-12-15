import type { GesturePoint, Mapped, Program } from './types.ts';
import { clamp, lerp } from './util.ts';
// Mapping Engine: czysta matematyka gest -> parametry dźwięku i obrazu. Bez DOM, bez audio: łatwe do testów i portu.

export const SCALES: Record<string, [name: string, steps: number[]]> = {
  chromatic: ['Chromatyczna', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
  major: ['Durowa', [0, 2, 4, 5, 7, 9, 11]],
  minor: ['Molowa', [0, 2, 3, 5, 7, 8, 10]],
  harmMinor: ['Molowa harmoniczna', [0, 2, 3, 5, 7, 8, 11]],
  majorPent: ['Pentatonika durowa', [0, 2, 4, 7, 9]],
  minorPent: ['Pentatonika molowa', [0, 3, 5, 7, 10]],
  blues: ['Bluesowa', [0, 3, 5, 6, 7, 10]],
  dorian: ['Dorycka', [0, 2, 3, 5, 7, 9, 10]],
  phrygian: ['Frygijska', [0, 1, 3, 5, 7, 8, 10]],
  lydian: ['Lidyjska', [0, 2, 4, 6, 7, 9, 11]],
  mixolydian: ['Miksolidyjska', [0, 2, 4, 5, 7, 9, 10]],
  locrian: ['Lokrycka', [0, 1, 3, 5, 6, 8, 10]],
  wholeTone: ['Całotonowa', [0, 2, 4, 6, 8, 10]],
  hirajoshi: ['Hirajoshi', [0, 2, 3, 7, 8]]
};
export const INSET = 0.05; // margines: systemowy gest "wstecz" na Androidzie zaczyna się od krawędzi

export class MappingEngine {
  base(pr: Program) {
    return 12 * (pr.tonal.oct + 1 + pr.patch.shift) + pr.tonal.root;
  }
  scale(pr: Program) {
    return (SCALES[pr.tonal.scale] || SCALES.major)[1];
  }
  degrees(pr: Program) {
    return this.scale(pr).length * pr.tonal.octs;
  }
  semis(d: number, pr: Program) {
    // stopień skali (także ułamkowy) -> półtony
    const s = this.scale(pr),
      n = s.length,
      at = (i: number) => 12 * Math.floor(i / n) + s[((i % n) + n) % n],
      f = Math.floor(d);
    return lerp(at(f), at(f + 1), d - f);
  }
  xOf(d: number, pr: Program) {
    const u = pr.patch.snap > 0 ? d / this.degrees(pr) : this.semis(d, pr) / (12 * pr.tonal.octs);
    return INSET + u * (1 - 2 * INSET);
  }
  guides(pr: Program) {
    const n = this.scale(pr).length,
      out = [];
    for (let d = 0; d <= this.degrees(pr); d++)
      out.push({ d, x: this.xOf(d, pr), midi: this.base(pr) + this.semis(d, pr), root: d % n === 0 });
    return out;
  }
  pitch(x: number, pr: Program) {
    const u = clamp((x - INSET) / (1 - 2 * INSET)),
      sn = pr.patch.snap;
    if (sn <= 0) return this.base(pr) + u * 12 * pr.tonal.octs;
    // "Magnes": im większe przyciąganie, tym bardziej płaski środek nuty i stromsze przejście między nutami.
    const d = u * this.degrees(pr),
      c = Math.round(d),
      f = d - c;
    const g = sn >= 0.995 ? 0 : Math.sign(f) * 0.5 * Math.abs(2 * f) ** (1 + 9 * sn * sn);
    return this.base(pr) + this.semis(c + g, pr);
  }
  map(g: Pick<GesturePoint, 'x' | 'y'> & Partial<GesturePoint>, pr: Program): Mapped {
    const p = pr.patch,
      y = clamp(g.y),
      sp = g.speed || 0,
      sw = g.swirl || 0,
      pres = g.press || 0,
      midi = this.pitch(g.x, pr);
    const on = (k: string) => p.y === k;
    let gain = on('volume') ? y ** 1.5 * 1.1 : 0.5 + 0.4 * y;
    gain *= (1 - p.dyn * 0.4 + p.dyn * 0.75 * sp) * (1 + pres * 0.4);
    gain *= clamp(2 ** ((-(midi - 60) / 12) * 0.2), 0.45, 1.5); // wyrównanie głośności: wysokie tony nie kłują w uszy
    const cut = (on('filter') ? lerp(-2.3, 2.6, y) : lerp(-0.6, 0.8, y)) + sp * p.dyn * 1.1 + pres * 0.8;
    return {
      midi,
      cents: (midi - 69) * 100,
      gain: gain * p.gain,
      cut,
      fm: p.fmI * (on('timbre') ? 0.1 + 2.2 * y : 1) + sw * p.swirl * 0.6 * (0.3 + p.fmI),
      morph: on('timbre') ? y : 0.5,
      noise: p.noise * (on('timbre') ? 0.4 + y : 1) * (0.6 + sp),
      vib: p.vibD * (on('vibrato') ? 0.2 + 4 * y : 1) + (on('vibrato') ? 40 * y : 0) + sw * p.swirl * 45,
      pan: clamp((g.x - 0.5) * 1.1, -0.8, 0.8),
      tone: clamp((g.x - INSET) / (1 - 2 * INSET)),
      bright: clamp(y * 0.7 + sp * 0.3),
      amp: clamp(gain),
      yRaw: y,
      sw,
      sp
    };
  }
}
