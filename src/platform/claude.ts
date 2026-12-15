import { zip } from '../engine/recording/export.ts';
import type { ExportFile } from '../engine/types.ts';
import type { DeviceAudio, SavedFile } from './native.ts';

// Warstwa platformy dla artefaktu Claude. Ten sam interfejs co native.ts, podmieniana przez tools/artifact.mjs.

interface Downloads {
  save(f: { filename: string; data: Blob }): Promise<unknown>;
}
interface ClaudeHost {
  use?(name: 'downloads'): Promise<Downloads>;
}
export type { DeviceAudio, SavedFile };
export const isNative: boolean = false;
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
