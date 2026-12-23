import type { RawHand } from './track.ts';

// Rozmowa z wątkiem, który liczy punkty dłoni.

/** Adresy plików MediaPipe w aplikacji. */
export interface HandAssets {
  loader: string;
  wasm: string;
  model: string;
}
export type ToWorker =
  | { type: 'init'; assets: HandAssets; hands: number }
  | { type: 'hands'; hands: number }
  | { type: 'frame'; image: ImageBitmap; t: number };
export type FromWorker =
  | { type: 'ready'; gpu: boolean }
  | { type: 'result'; t: number; aspect: number; hands: RawHand[]; ms: number; dark: boolean }
  | { type: 'error'; text: string };
