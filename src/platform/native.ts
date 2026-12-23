import { Capacitor, type PluginListenerHandle, registerPlugin } from '@capacitor/core';
import type { ExportFile } from '../engine/types.ts';
import type { HandPlatform } from '../hand/link.ts';
import type { Ble, BleEvents, BleStatus } from '../motion/ble.ts';
import handLoader from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url';
import handWasm from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url';
import handModel from '../assets/hand_landmarker.task?url';

// Most do Androida. Kod natywny: native/android/java/FluxoraNativePlugin.java.
// W przeglądarce (npm run dev) zapis działa jako zwykłe pobranie pliku.

export interface DeviceAudio {
  lowLatency: boolean;
  proAudio: boolean;
  sampleRate: number;
  framesPerBuffer: number;
  webView: string;
  model?: string;
}
/** renderer = padł sam silnik strony i aplikacja podniosła go od nowa. */
export interface ExitInfo {
  text: string;
  renderer: boolean;
}
interface FluxoraNative {
  begin(o: { name: string; mime: string }): Promise<{ id: string }>;
  write(o: { id: string; data: string }): Promise<void>;
  finish(o: { id: string }): Promise<{ uri: string; place: string }>;
  abort(o: { id: string }): Promise<void>;
  share(o: { uri: string; mime: string; title: string }): Promise<void>;
  keepAwake(o: { on: boolean }): Promise<void>;
  screen(): Promise<{ tv: boolean }>;
  deviceAudio(): Promise<DeviceAudio>;
  refreshRate(o: { high: boolean }): Promise<void>;
  exitInfo(): Promise<ExitInfo>;
  audioFocus(o: { on: boolean }): Promise<{ granted: boolean }>;
}

export const isNative: boolean = Capacitor.isNativePlatform();
/** Gdzie działa aplikacja. Wersja w artefakcie Claude podmienia ten plik na claude.ts. */
export const host: 'android' | 'web' | 'claude' = isNative ? 'android' : 'web';
/** Przed startem: sprawdza, czy to telewizor. */
export const prepare = async () => {
  if (!isNative) tv = new URLSearchParams(location.search).has('tv');
  else {
    const late = new Promise<{ tv: boolean }>((ok) => setTimeout(() => ok({ tv: false }), 800));
    tv = (await Promise.race([plugin.screen(), late]).catch(() => ({ tv: false }))).tv;
  }
};
/** Aplikacja działa na telewizorze: steruje nią pilot, a nie dotyk. */
export let tv = false;
export const canSave = () => true;
const plugin = registerPlugin<FluxoraNative>('FluxoraNative');

export interface SavedFile {
  filename: string;
  place: string;
  uri?: string;
  mime: string;
}

const CHUNK = 768 * 1024; // wielokrotność 3, więc kolejne porcje base64 składają się bez dopełnienia

function base64(blob: Blob): Promise<string> {
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',', 2)[1] ?? '');
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });
}

/** Zapisuje plik we wspólnej pamięci telefonu: Muzyka, Filmy albo Pobrane, w folderze FLUXORA. */
export async function saveFile(f: ExportFile, progress?: (p: number) => void): Promise<SavedFile> {
  const mime = f.data.type.split(';')[0] || 'application/octet-stream';
  if (!isNative) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f.data);
    a.download = f.filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return { filename: f.filename, place: 'Pobrane', mime };
  }
  const { id } = await plugin.begin({ name: f.filename, mime });
  try {
    for (let i = 0; i < f.data.size; i += CHUNK) {
      await plugin.write({ id, data: await base64(f.data.slice(i, i + CHUNK)) });
      progress?.(Math.min(1, (i + CHUNK) / f.data.size));
    }
    const { uri, place } = await plugin.finish({ id });
    return { filename: f.filename, place, uri, mime };
  } catch (e) {
    await plugin.abort({ id }).catch(() => {});
    throw e;
  }
}

export async function shareFile(f: SavedFile) {
  if (isNative && f.uri) await plugin.share({ uri: f.uri, mime: f.mime, title: f.filename });
}
export function keepAwake(on: boolean) {
  if (isNative) plugin.keepAwake({ on }).catch(() => {});
}
export async function deviceAudio(): Promise<DeviceAudio | null> {
  if (!isNative) return null;
  try {
    return await plugin.deviceAudio();
  } catch {
    return null;
  }
}
/** Czy motyw powitalny może zagrać (on), oraz oddanie dźwięku po nim (!on). */
export async function welcomeFocus(on: boolean): Promise<boolean> {
  if (!isNative) return true;
  try {
    return (await plugin.audioFocus({ on })).granted;
  } catch {
    return false;
  }
}
/** Czy to środowisko w ogóle pozwala nagrywać mikrofonem. */
export const micAllowed = () => !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
/** Pełne odświeżanie ekranu (90, 120 Hz) tylko na telefonach, które mają na nie zapas mocy. */
export function refreshRate(high: boolean) {
  if (isNative) plugin.refreshRate({ high }).catch(() => {});
}
export async function exitInfo(): Promise<ExitInfo | null> {
  if (!isNative) return null;
  try {
    return await plugin.exitInfo();
  } catch {
    return null;
  }
}

const local = (path: string) => new URL(path, document.baseURI).href;
/** Śledzenie dłoni: wątek i pliki modelu są w aplikacji, więc działa bez internetu. */
export const handPlatform: HandPlatform = {
  worker: () => new Worker(new URL('../hand/worker.ts', import.meta.url), { type: 'module' }),
  assets: { loader: local(handLoader), wasm: local(handWasm), model: local(handModel) }
};

// --- Bluetooth. Kod natywny: native/android/java/FluxoraMotionPlugin.java ---
interface Packets {
  address: string;
  /** Czas odebrania w ms na zegarze telefonu i bajty w base64, w kolejności przyjścia. */
  times: number[];
  data: string[];
  /** Kiedy odebrano pierwszy pakiet według zegara ściennego. */
  wall: number;
}
interface FluxoraMotion {
  status(): Promise<BleStatus>;
  prepare(): Promise<BleStatus>;
  scan(o: { on: boolean; quick: boolean }): Promise<void>;
  connect(o: Record<string, string | undefined>): Promise<void>;
  disconnect(o: { address: string }): Promise<void>;
  write(o: { address: string; characteristic: string; data: string }): Promise<void>;
  rssi(o: { address: string }): Promise<void>;
  addListener(e: 'data', f: (x: Packets) => void): Promise<PluginListenerHandle>;
  addListener<K extends Exclude<keyof BleEvents, 'data'>>(
    e: K,
    f: (x: BleEvents[K]) => void
  ): Promise<PluginListenerHandle>;
}
/** Radio telefonu. null = platforma go nie ma, wtedy działa tylko symulator. */
export function bluetooth(): Ble | null {
  if (!isNative) return null;
  const p = registerPlugin<FluxoraMotion>('FluxoraMotion');
  return {
    listen(h) {
      for (const k of ['found', 'state', 'battery', 'rssi', 'adapter'] as const) void p.addListener(k, (e) => h(k, e));
      void p.addListener('data', (e) =>
        h('data', {
          address: e.address,
          packets: e.times.map((t, i) => ({
            t: t / 1000,
            bytes: Uint8Array.from(atob(e.data[i]), (c) => c.charCodeAt(0))
          })),
          delay: Date.now() - e.wall
        })
      );
    },
    status: () => p.status(),
    prepare: () => p.prepare(),
    scan: (on, quick = false) => p.scan({ on, quick }),
    connect: (address, d) =>
      p.connect({ address, service: d.service, notify: d.notify, battery: d.battery, led: d.led }),
    disconnect: (address) => p.disconnect({ address }),
    write: (address, characteristic, bytes) =>
      p.write({ address, characteristic, data: btoa(String.fromCharCode(...bytes)) }),
    rssi: (address) => p.rssi({ address })
  };
}

// --- aktualizacja z poziomu aplikacji ---
interface FluxoraUpdate {
  current(): Promise<{ code: number; name: string; allowed: boolean }>;
  allow(): Promise<void>;
  download(o: { url: string; sha256: string; code: number }): Promise<{ sha256: string }>;
  install(): Promise<void>;
  clean(): Promise<void>;
  addListener(e: 'progress', f: (x: { p: number }) => void): Promise<PluginListenerHandle>;
}
/** Pobieranie i instalacja nowego APK. null poza aplikacją na Androida. */
export const updater: FluxoraUpdate | null = isNative ? registerPlugin<FluxoraUpdate>('FluxoraUpdate') : null;
