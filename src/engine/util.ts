// Wspólne narzędzia: bez zależności od DOM i Web Audio.
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o));
export const rnd = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

const NOTE = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'H'];
export const ROOTS = NOTE;
export const noteName = (m: number) => {
  m = Math.round(m);
  return NOTE[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
};
export const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12);

export class Emitter<E extends object = Record<string, unknown>> {
  private h: { [K in keyof E]?: ((v: E[K]) => void)[] } = {};

  on<K extends keyof E>(k: K, f: (v: E[K]) => void): this {
    (this.h[k] ||= []).push(f);
    return this;
  }
  /** Jak on(), ale zwraca funkcję odpinającą (dla efektów Reacta). */
  listen<K extends keyof E>(k: K, f: (v: E[K]) => void): () => void {
    this.on(k, f);
    return () => {
      this.h[k] = this.h[k]?.filter((x) => x !== f);
    };
  }
  emit<K extends keyof E>(k: K, v?: E[K]): void {
    for (const f of this.h[k] || []) f(v as E[K]);
  }
}
