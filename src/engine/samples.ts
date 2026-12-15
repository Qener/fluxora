import type { Patch } from './types.ts';
import { clamp } from './util.ts';

// Sample użytkownika: mono, do 30 s, w pamięci urządzenia. Silnik czyta je synchronicznie z mapy w pamięci,
// dzięki czemu działają także w podglądzie, w nagraniach i w eksporcie WAV.

export interface Sample {
  id: string;
  name: string;
  sr: number;
  data: Float32Array;
  /** Wykryta nuta (MIDI); null = dźwięk bez wyraźnej wysokości. */
  root: number | null;
}
/** Zapis w pliku sesji: 16 bitów w base64. */
export interface PackedSample {
  name: string;
  sr: number;
  root: number | null;
  pcm: string;
}
export const MAX_SECONDS = 30;
export const PREFIX = 'smp:';

const ask = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });

export class SampleBank {
  readonly map = new Map<string, Sample>();
  /** false = sampel zniknie po zamknięciu aplikacji. */
  kept = true;
  private db: IDBDatabase | null = null;

  get list() {
    return [...this.map.values()];
  }
  async open() {
    try {
      const r = indexedDB.open('sonicflow-samples', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('samples', { keyPath: 'id' });
      this.db = await ask(r);
      for (const s of await ask<Sample[]>(this.db.transaction('samples').objectStore('samples').getAll()))
        this.map.set(s.id, s);
    } catch {
      this.kept = false;
    }
  }
  async put(s: Sample) {
    this.map.set(s.id, s);
    try {
      if (!this.db) throw Error('brak bazy');
      await ask(this.db.transaction('samples', 'readwrite').objectStore('samples').put(s));
    } catch {
      this.kept = false;
    }
    return s;
  }
  async remove(id: string) {
    this.map.delete(id);
    try {
      await ask(this.db!.transaction('samples', 'readwrite').objectStore('samples').delete(id));
    } catch {}
  }
  pack(id: string): PackedSample | null {
    const s = this.map.get(id);
    if (!s) return null;
    const i16 = Int16Array.from(s.data, (v) => Math.round(clamp(v, -1, 1) * 32767));
    const u = new Uint8Array(i16.buffer);
    let b = '';
    for (let i = 0; i < u.length; i += 32768) b += String.fromCharCode(...u.subarray(i, i + 32768));
    return { name: s.name, sr: s.sr, root: s.root, pcm: btoa(b) };
  }
  async unpack(id: string, p: PackedSample) {
    if (this.map.has(id)) return;
    if (typeof p?.pcm !== 'string' || !(p.sr >= 8000 && p.sr <= 192000)) throw Error('zły sampel');
    const b = atob(p.pcm);
    const u = Uint8Array.from({ length: b.length & ~1 }, (_, i) => b.charCodeAt(i));
    const data = Float32Array.from(new Int16Array(u.buffer), (v) => v / 32767).subarray(
      0,
      Math.floor(p.sr * MAX_SECONDS)
    );
    await this.put({
      id,
      name: String(p.name).slice(0, 28),
      sr: p.sr,
      root: typeof p.root === 'number' ? p.root : null,
      data
    });
  }
}
export const SAMPLES = new SampleBank();

/** Plik audio → sampel: mono, bez ciszy na początku i na końcu, wyrównany poziom, wykryta nuta. */
export function makeSample(name: string, channels: Float32Array[], sr: number): Sample {
  const n = Math.min(channels[0].length, Math.floor(sr * MAX_SECONDS));
  const mono = new Float32Array(n);
  for (const c of channels) for (let i = 0; i < n; i++) mono[i] += c[i] / channels.length;
  let peak = 0;
  for (const v of mono) peak = Math.max(peak, Math.abs(v));
  if (!(peak > 0.0005)) throw Error('cisza');
  const gate = peak * 0.012;
  let a = 0;
  let b = n - 1;
  while (a < b && Math.abs(mono[a]) < gate) a++;
  while (b > a && Math.abs(mono[b]) < gate) b--;
  const data = mono.slice(Math.max(0, a - Math.floor(sr * 0.002)), Math.min(n, b + Math.floor(sr * 0.02)));
  if (data.length < sr * 0.02) throw Error('za krótki');
  for (let i = 0; i < data.length; i++) data[i] *= 0.95 / peak;
  return {
    id: 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36),
    name: name.slice(0, 28),
    sr,
    data,
    root: detectRoot(data, sr)
  };
}
/** Wysokość dźwięku metodą autokorelacji w najgłośniejszym miejscu. Zwraca numer nuty MIDI (ułamkowy) albo null. */
export function detectRoot(d: Float32Array, sr: number): number | null {
  const k = Math.max(1, Math.floor(sr / 12000));
  const rate = sr / k;
  const x = new Float32Array(Math.floor(d.length / k));
  for (let i = 0; i < x.length; i++) {
    let s = 0;
    for (let j = 0; j < k; j++) s += d[i * k + j];
    x[i] = s / k;
  }
  const W = Math.min(1600, Math.floor(x.length / 2));
  const lo = Math.floor(rate / 1200);
  const hi = Math.min(W, Math.floor(rate / 45));
  if (hi <= lo * 2) return null;
  let at = 0;
  let best = 0;
  for (let i = 0; i + W + hi < x.length; i += Math.max(1, W >> 1)) {
    let e = 0;
    for (let j = 0; j < W; j += 4) e += x[i + j] ** 2;
    if (e > best) {
      best = e;
      at = i;
    }
  }
  // dalej niż sam atak: tuż po uderzeniu wysokość bywa niepewna
  at = Math.min(at + Math.floor(rate * 0.04), Math.max(0, x.length - W - hi - 1));
  const r: number[] = [];
  let top = 0;
  for (let t = 0; t <= hi; t++) {
    let s = 0;
    let e0 = 0;
    let e1 = 0;
    for (let j = 0; j < W; j++) {
      const p = x[at + j] || 0;
      const q = x[at + j + t] || 0;
      s += p * q;
      e0 += p * p;
      e1 += q * q;
    }
    r[t] = s / Math.sqrt(e0 * e1 + 1e-12);
    if (t >= lo) top = Math.max(top, r[t]);
  }
  if (top < 0.8) return null;
  for (let t = Math.max(lo, 2); t < hi; t++)
    if (r[t] > top * 0.93 && r[t] >= r[t - 1] && r[t] >= r[t + 1]) {
      const den = r[t - 1] - 2 * r[t] + r[t + 1];
      const f = rate / (t + (den ? (0.5 * (r[t - 1] - r[t + 1])) / den : 0));
      return 69 + 12 * Math.log2(f / 440);
    }
  return null;
}
/** Wycinek gotowy do grania: odwrócony na życzenie, bez trzasków na brzegach i na złączu pętli. */
export function cutSample(s: Sample, p: Pick<Patch, 'smS' | 'smE' | 'smL' | 'smV'>): Float32Array {
  const n = s.data.length;
  const min = Math.floor(s.sr * 0.02);
  const a = Math.min(Math.floor(Math.min(p.smS, p.smE) * n), n - min);
  const b = Math.max(a + min, Math.floor(Math.max(p.smS, p.smE) * n));
  const o = s.data.slice(a, b);
  if (p.smV) o.reverse();
  if (p.smL) {
    // koniec przenika w początek: pętla jest krótsza o długość przejścia
    const f = Math.min(Math.floor(o.length / 3), Math.floor(s.sr * 0.06));
    const loop = o.slice(0, o.length - f);
    for (let i = 0; i < f; i++) {
      const u = i / f;
      loop[i] = o[i] * Math.sqrt(u) + o[o.length - f + i] * Math.sqrt(1 - u);
    }
    return loop;
  }
  const f = Math.min(Math.floor(s.sr * 0.003), o.length >> 2);
  for (let i = 0; i < f; i++) {
    o[i] *= i / f;
    o[o.length - 1 - i] *= i / f;
  }
  return o;
}
/** Głośność dopasowana do reszty biblioteki. */
export function sampleGain(s: Sample) {
  const w = Math.max(1, Math.floor(s.sr * 0.2));
  let best = 0;
  for (let i = 0; i < s.data.length; i += w) {
    let e = 0;
    const end = Math.min(s.data.length, i + w);
    for (let j = i; j < end; j++) e += s.data[j] ** 2;
    best = Math.max(best, e / w);
  }
  return clamp(0.3 / Math.sqrt(best || 1), 0.4, 2.2);
}
