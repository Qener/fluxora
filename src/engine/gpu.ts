import type { Tier } from './device.ts';

// Górny poziom obrazu z nazwy układu graficznego i pamięci telefonu.
// Pomiar silnika liczy na procesorze, a w tanich telefonach to grafika nie nadąża za dużym ekranem:
// Redmi Note 9 ma szybki procesor i najsłabszą odmianę Mali przy ekranie 1080×2340.

const RULES: [RegExp, Tier][] = [
  // ARM Mali
  [/Mali-(4\d\d|T6\d\d|T7\d\d|G31)\b/i, 0],
  [/Mali-(T8\d\d|G51|G52|G57 MC[12]|G68 MC[1-4])\b/i, 1],
  [/Mali-(G57|G68|G72|G71)\b/i, 2],
  // Qualcomm Adreno
  [/Adreno \(TM\) (3\d\d|4\d\d|50[4-9])\b/i, 0],
  [/Adreno \(TM\) (51\d|530|60\d|61[0-6])\b/i, 1],
  [/Adreno \(TM\) (54\d|61[89]|620|630|64[0-4])\b/i, 2],
  // Imagination PowerVR w tanich MediaTekach
  [/PowerVR Rogue GE8\d\d\d|PowerVR Rogue G6\d\d\d/i, 0],
  [/PowerVR (Rogue|B-Series)/i, 1]
];
/** Najwyższy poziom obrazu dla tego układu. 3 = bez ograniczeń (nieznany albo mocny układ). */
export function gpuCap(renderer: string, memory?: number): Tier {
  let cap: Tier = 3;
  for (const [re, t] of RULES)
    if (re.test(renderer)) {
      cap = t;
      break;
    }
  // 2 GB i mniej (telefon z 3 GB zgłasza się jako 2): system zamyka aplikacje bez ostrzeżenia
  if (memory && memory <= 2 && cap > 1) cap = 1;
  return cap;
}
