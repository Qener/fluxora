import { zip } from '../engine/recording/export.ts';
import type { ExportFile } from '../engine/types.ts';
import type { HandPlatform } from '../hand/link.ts';
import type { Ble } from '../motion/ble.ts';
import type { DeviceAudio, ExitInfo, SavedFile } from './native.ts';

// Warstwa platformy dla artefaktu Claude. Ten sam interfejs co native.ts, podmieniana przez tools/artifact.mjs.

interface Downloads {
  save(f: { filename: string; data: Blob }): Promise<unknown>;
}
interface ClaudeHost {
  use?(name: 'downloads'): Promise<Downloads>;
}
export type { DeviceAudio, ExitInfo, SavedFile };
export const isNative: boolean = false;
export const tv: boolean = new URLSearchParams(location.search).has('tv');
export const host: 'android' | 'web' | 'claude' = 'claude';

let downloads: Downloads | null = null;
(window as unknown as { claude?: ClaudeHost }).claude
  ?.use?.('downloads')
  .then((d) => {
    downloads = d;
  })
  .catch(() => {});
export const canSave = () => downloads !== null;

export async function saveFile(f: ExportFile, _progress?: (p: number) => void): Promise<SavedFile> {
  if (!downloads) throw Error('unavailable');
  // claude.ai nie przyjmuje plików .wav wprost, więc trafiają do archiwum
  const file = f.filename.endsWith('.wav')
    ? { filename: f.filename.replace(/\.wav$/, '-wav.zip'), data: await zip([{ name: f.filename, blob: f.data }]) }
    : f;
  try {
    await downloads.save({ filename: file.filename, data: file.data });
  } catch (e) {
    throw (e as { code?: string })?.code === 'declined' ? Error('cancelled') : e;
  }
  return { filename: file.filename, place: 'Pobrane', mime: file.data.type };
}
export async function shareFile(_f: SavedFile) {}
export function keepAwake(_on: boolean) {}
export const deviceAudio = async (): Promise<DeviceAudio | null> => null;
export const welcomeFocus = async (_on: boolean) => true;
/** Strona artefaktu działa w ramce: mikrofon jest dostępny tylko wtedy, gdy ramka dostała do niego prawo. */
export const micAllowed = () => {
  const d = document as unknown as Record<string, { allowsFeature?(f: string): boolean } | undefined>;
  const ok = (d.permissionsPolicy ?? d.featurePolicy)?.allowsFeature?.('microphone') ?? false;
  return ok && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
};

const ask = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
const openDb = (name: string, stores: [string, boolean][]) => {
  const r = indexedDB.open(name, 1);
  r.onupgradeneeded = () =>
    stores.forEach(([s, id]) => r.result.createObjectStore(s, id ? { keyPath: 'id' } : undefined));
  return ask(r);
};
/** Jednorazowo przenosi dane podglądu zapisane pod poprzednimi nazwami pamięci. Stare zostają jako kopia. */
async function move(from: string, to: string) {
  if (localStorage.getItem(to + '.moved')) return;
  for (const k of Object.keys(localStorage))
    if (k.startsWith(from + '.')) {
      const n = to + k.slice(from.length);
      if (localStorage.getItem(n) === null) localStorage.setItem(n, localStorage.getItem(k)!);
    }
  const have = (await indexedDB.databases()).map((d) => d.name);
  const bases: [string, [string, boolean][]][] = [
    [
      '',
      [
        ['sessions', true],
        ['media', false]
      ]
    ],
    ['-samples', [['samples', true]]]
  ];
  for (const [tail, stores] of bases) {
    if (!have.includes(from + tail)) continue;
    const a = await openDb(from + tail, stores);
    const b = await openDb(to + tail, stores);
    for (const [s, id] of stores) {
      const src = a.transaction(s).objectStore(s);
      const [keys, rows] = await Promise.all([ask(src.getAllKeys()), ask<unknown[]>(src.getAll())]);
      const dst = b.transaction(s, 'readwrite').objectStore(s);
      await Promise.all(rows.map((v, i) => ask(id ? dst.put(v) : dst.put(v, keys[i]))));
    }
    a.close();
    b.close();
  }
  localStorage.setItem(to + '.moved', '1');
}
export async function prepare() {
  try {
    await Promise.race([move('sonicflow', 'fluxora'), new Promise((ok) => setTimeout(ok, 5000))]);
  } catch {
    // bez dostępu do pamięci aplikacja startuje z ustawieniami domyślnymi
  }
}
export function refreshRate(_high: boolean) {}
export const exitInfo = async (): Promise<ExitInfo | null> => null;
const local = (path: string) => new URL('hand/' + path, document.baseURI).href;
/** Śledzenie dłoni: pliki leżą obok strony. Nazwy nadaje tools/artifact.mjs. */
export const handPlatform: HandPlatform = {
  worker: () => new Worker(local('worker.js'), { type: 'module' }),
  assets: { loader: local('loader.js'), wasm: local('vision.wasm'), model: local('model.txt') }
};
/** Artefakt nie ma dostępu do Bluetooth: kontrolery można wypróbować symulatorem. */
export const bluetooth = (): Ble | null => null;
export const updater = null;
