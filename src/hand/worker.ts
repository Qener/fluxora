import { HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision';
import { Exposure } from './light.ts';
import type { FromWorker, ToWorker } from './protocol.ts';
import type { P3 } from './track.ts';

// Osobny wątek: model liczy się tutaj, więc nie zatrzymuje dźwięku ani symulacji cieczy.

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
  postMessage(m: FromWorker): void;
};
const TINY = 32;
let model: HandLandmarker | null = null;
let last = 0;
const light = new Exposure();
const small = new OffscreenCanvas(TINY, TINY).getContext('2d', { willReadFrequently: true })!;
const big = new OffscreenCanvas(2, 2).getContext('2d')!;
/** Prostokąt ostatniej dłoni na obrazie, 0–1. */
let box: [number, number, number, number] | null = null;

const points = (list: { x: number; y: number; z: number }[]): P3[] => list.map((p) => [p.x, p.y, p.z]);
function brightness(image: ImageBitmap) {
  const [x, y, w, h] = box ?? [0.2, 0.2, 0.6, 0.6];
  small.drawImage(image, x * image.width, y * image.height, w * image.width, h * image.height, 0, 0, TINY, TINY);
  const d = small.getImageData(0, 0, TINY, TINY).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
  return sum / (TINY * TINY);
}
function around(image: P3[]): [number, number, number, number] {
  // samo śródręcze: palce zostawiają między sobą tło, które zawyża wynik
  const palm = [0, 5, 9, 13, 17].map((i) => image[i]);
  const xs = palm.map((p) => p[0]);
  const ys = palm.map((p) => p[1]);
  const x = Math.max(0, Math.min(...xs));
  const y = Math.max(0, Math.min(...ys));
  return [x, y, Math.max(0.02, Math.min(1, Math.max(...xs)) - x), Math.max(0.02, Math.min(1, Math.max(...ys)) - y)];
}

async function init(m: Extract<ToWorker, { type: 'init' }>) {
  const files = { wasmLoaderPath: m.assets.loader, wasmBinaryPath: m.assets.wasm };
  const r = await fetch(m.assets.model);
  if (!r.ok) throw Error('model ' + r.status);
  // strona artefaktu nie podaje plików .task, więc model leży tam jako tekst base64
  const bytes = m.assets.model.endsWith('.txt')
    ? Uint8Array.from(atob(await r.text()), (c) => c.charCodeAt(0))
    : new Uint8Array(await r.arrayBuffer());
  const { default: factory } = (await import(/* @vite-ignore */ m.assets.loader)) as { default: unknown };
  const make = (delegate: 'GPU' | 'CPU') => {
    // MediaPipe zużywa tę zmienną przy każdym uruchomieniu, a moduł ustawia ją tylko raz
    (self as unknown as { ModuleFactory: unknown }).ModuleFactory = factory;
    return HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer: bytes.slice(), delegate },
      runningMode: 'VIDEO',
      numHands: m.hands,
      // niżej niż domyślne 0,5: niepewne dłonie odsiewa HandTracker, a dźwięk rzadziej się urywa
      minHandDetectionConfidence: 0.45,
      minHandPresenceConfidence: 0.45,
      minTrackingConfidence: 0.45
    });
  };
  let gpu = true;
  try {
    model = await make('GPU');
  } catch {
    gpu = false;
    model = await make('CPU');
  }
  scope.postMessage({ type: 'ready', gpu });
}
function frame(image: ImageBitmap, t: number) {
  const from = performance.now();
  const aspect = image.width / image.height;
  let source: ImageBitmap | OffscreenCanvas = image;
  if (light.gain > 1.05) {
    const c = big.canvas;
    if (c.width !== image.width || c.height !== image.height)
      Object.assign(c, { width: image.width, height: image.height });
    big.filter = `brightness(${light.gain.toFixed(2)})`;
    big.drawImage(image, 0, 0);
    source = c;
  }
  // model wymaga rosnącego czasu w pełnych milisekundach
  last = Math.max(last + 1, Math.round(t * 1000));
  const r: HandLandmarkerResult = model!.detectForVideo(source, last);
  const hands = r.landmarks.map((p, i) => ({
    score: r.handedness[i]?.[0]?.score ?? 0,
    image: points(p),
    world: points(r.worldLandmarks[i])
  }));
  box = hands[0] ? around(hands[0].image) : null;
  light.update(brightness(image), hands.length > 0);
  image.close();
  scope.postMessage({ type: 'result', t, aspect, hands, ms: performance.now() - from, dark: light.dark });
}

scope.onmessage = ({ data: m }) => {
  const fail = (e: unknown) => scope.postMessage({ type: 'error', text: String((e as Error)?.message ?? e) });
  if (m.type === 'init') void init(m).catch(fail);
  else if (m.type === 'hands') void model?.setOptions({ numHands: m.hands }).catch(fail);
  else
    try {
      if (model) frame(m.image, m.t);
      else m.image.close();
    } catch (e) {
      fail(e);
    }
};
