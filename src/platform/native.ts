import { Capacitor, registerPlugin } from '@capacitor/core';
import type { ExportFile } from '../engine/types.ts';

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
  deviceAudio(): Promise<DeviceAudio>;
  refreshRate(o: { high: boolean }): Promise<void>;
  exitInfo(): Promise<ExitInfo>;
  audioFocus(o: { on: boolean }): Promise<{ granted: boolean }>;
}

export const isNative: boolean = Capacitor.isNativePlatform();
/** Gdzie działa aplikacja. Wersja w artefakcie Claude podmienia ten plik na claude.ts. */
export const host: 'android' | 'web' | 'claude' = isNative ? 'android' : 'web';
/** Czynności przed startem aplikacji. Na telefonie nic nie trzeba robić. */
export const prepare = async () => {};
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
