import { hexRgb } from '../engine/util.ts';

export const clock = (t: number) => {
  const s = Math.max(0, Math.floor(t));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
/** Kula w barwach brzmienia. */
export const orb = (p: string[]) =>
  `radial-gradient(circle at 32% 28%,${p[3]} 0 6%,transparent 34%),` +
  `radial-gradient(circle at 72% 70%,${p[2]},transparent 62%),linear-gradient(140deg,${p[0]},${p[1]})`;

/** Akcent interfejsu wybrany z palety tak, by był czytelny na ciemnym tle. */
export function accent(pal: string[]) {
  const lum = (h: string) => {
    const [r, g, b] = hexRgb(h);
    return 0.3 * r + 0.59 * g + 0.11 * b;
  };
  const best = [...pal].sort((a, b) => Math.abs(lum(a) - 0.68) - Math.abs(lum(b) - 0.68))[0];
  if (lum(best) >= 0.4) return best;
  return `rgb(${hexRgb(best)
    .map((v) => Math.round((v * 0.55 + 0.45) * 255))
    .join()})`;
}
