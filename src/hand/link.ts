import type { FluxoraCore } from '../engine/core.ts';
import type { KeyValueStorage } from '../engine/types.ts';
import { clamp, Emitter } from '../engine/util.ts';
import { AirHands, type Style, STYLES } from './engine.ts';
import type { FromWorker, HandAssets, ToWorker } from './protocol.ts';
import { HandTracker, type TrackConfig, type TrackedHand } from './track.ts';

// Łącznik: aparat -> wątek z modelem -> śledzenie -> gesty. Pamięta ustawienia i pilnuje, żeby aparat działał
// tylko wtedy, gdy ktoś naprawdę gra dłonią.

export interface HandSettings extends TrackConfig {
  style: Style;
}
export const DEFAULTS: HandSettings = { hands: 2, reach: 0.7, smooth: 0.4, style: 'theremin' };
export function complete(raw: unknown): HandSettings {
  const o = (raw ?? {}) as Partial<HandSettings>;
  const num = (v: unknown, a: number, b: number, d: number) =>
    typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d;
  return {
    hands: o.hands === 1 ? 1 : 2,
    reach: num(o.reach, 0.4, 1, DEFAULTS.reach),
    smooth: num(o.smooth, 0, 1, DEFAULTS.smooth),
    style: typeof o.style === 'string' && Object.hasOwn(STYLES, o.style) ? o.style : DEFAULTS.style
  };
}

/** Część zależna od platformy: skąd wziąć wątek i pliki modelu. */
export interface HandPlatform {
  worker(): Worker;
  assets: HandAssets;
}
export type HandState = 'off' | 'camera' | 'model' | 'on';

const REASON: Record<string, string> = {
  NotAllowedError:
    'Brak zgody na aparat. Dotknij przycisku jeszcze raz, a jeśli to nie pomoże, zezwól na aparat w ustawieniach.',
  NotFoundError: 'Nie widzę przedniego aparatu w tym urządzeniu.',
  NotReadableError: 'Aparat jest zajęty przez inną aplikację. Zamknij ją i spróbuj ponownie.'
};
const why = (e: unknown) => {
  const x = e as Error;
  return REASON[x?.name] ?? 'Nie udało się uruchomić śledzenia dłoni: ' + (x?.message || 'nieznany błąd');
};

export class HandLink extends Emitter<{ change: void }> {
  state: HandState = 'off';
  error = '';
  config: HandSettings;
  readonly engine: AirHands;
  /** Dłonie z ostatniej klatki, do rysowania. */
  hands: readonly TrackedHand[] = [];
  /** Klatki na sekundę i czas liczenia jednej w ms. */
  fps = 0;
  ms = 0;
  dark = false;
  gpu = false;
  stream: MediaStream | null = null;
  private tracker: HandTracker;
  private core: FluxoraCore;
  private store: KeyValueStorage;
  private platform: HandPlatform | null = null;
  private video: HTMLVideoElement | null = null;
  private worker: Worker | null = null;
  private loading: Promise<void> | null = null;
  private busy = false;
  private sentAt = 0;
  private run = 0;
  private asleep = false;
  private lastT = 0;
  private loop = '';

  constructor(core: FluxoraCore, store: KeyValueStorage) {
    super();
    this.core = core;
    this.store = store;
    this.config = complete(store.get('hand.config', null));
    this.tracker = new HandTracker(this.config);
    this.engine = new AirHands({
      now: () => performance.now() / 1000,
      prog: () => core.settings.prog,
      input: (ev) => {
        if (!core.frozen || ev.type === 'up') core.input(ev);
      }
    });
    this.engine.style = this.config.style;
    let prog = core.settings.prog;
    core.settings.on('change', (k) => {
      if (k === 'program' && prog !== core.settings.prog) this.engine.renote();
      prog = core.settings.prog;
    });
    core.looper.on('change', () => {
      const s = core.looper.state;
      // trzymana nuta zaczyna się od nowa, żeby trafiła do pętli od jej początku
      if (s !== this.loop && (s === 'armed' || s === 'over')) this.engine.renote();
      this.loop = s;
    });
  }
  use(p: HandPlatform) {
    this.platform = p;
  }
  get active() {
    return this.state !== 'off';
  }
  edit(o: Partial<HandSettings>) {
    this.config = complete({ ...this.config, ...o });
    this.tracker.config = this.config;
    this.engine.setStyle(this.config.style);
    if (o.hands) this.post({ type: 'hands', hands: this.config.hands });
    this.store.set('hand.config', this.config);
    this.emit('change');
  }
  private set(s: HandState) {
    this.state = s;
    this.emit('change');
  }
  private post(m: ToWorker, move: Transferable[] = []) {
    this.worker?.postMessage(m, move);
  }

  // --- aparat i model ---
  async start() {
    if (this.active || !this.platform) return;
    const run = ++this.run;
    this.error = '';
    this.asleep = false;
    this.set('camera');
    try {
      await this.open(run);
      if (run !== this.run) return;
      this.set('model');
      await this.load();
      if (run !== this.run) return;
      this.set('on');
      this.watch(run);
    } catch (e) {
      if (run === this.run) this.stop(why(e));
    }
  }
  private async open(run: number) {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(Error(), { name: 'NotFoundError' });
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }
    });
    // zgoda mogła przyjść już po wyłączeniu
    if (run !== this.run) return stream.getTracks().forEach((t) => t.stop());
    this.stream = stream;
    stream.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (this.stream === stream) this.stop('Aparat się wyłączył. Włącz granie dłonią ponownie.');
    });
    const v = (this.video ??= document.createElement('video'));
    v.muted = v.playsInline = true;
    v.srcObject = stream;
    await v.play();
  }
  private load() {
    // wątek zostaje po wyłączeniu, więc następne włączenie jest natychmiastowe
    if (this.loading) {
      this.post({ type: 'hands', hands: this.config.hands });
      return this.loading;
    }
    return (this.loading = new Promise<void>((ok, no) => {
      const w = (this.worker = this.platform!.worker());
      w.onerror = (e) => {
        this.drop();
        no(Error(e.message || 'wątek nie wystartował'));
        if (this.state === 'on') this.stop('Śledzenie dłoni przerwało pracę. Włącz je ponownie.');
      };
      w.onmessage = ({ data }: MessageEvent<FromWorker>) => {
        if (data.type === 'ready') {
          this.gpu = data.gpu;
          ok();
        } else if (data.type === 'result') this.result(data);
        else {
          this.drop();
          no(Error(data.text));
          if (this.state === 'on') this.stop('Śledzenie dłoni przerwało pracę. Włącz je ponownie.');
        }
      };
      this.post({ type: 'init', assets: this.platform!.assets, hands: this.config.hands });
    }));
  }
  private drop() {
    this.worker?.terminate();
    this.worker = null;
    this.loading = null;
    this.busy = false;
  }
  /** Zawsze najnowsza klatka: gdy model nie nadąża, starsze przepadają, zamiast ustawiać się w kolejce. */
  private watch(run: number) {
    const v = this.video!;
    let time = -1;
    const next = () => {
      if (run !== this.run || this.state !== 'on') return;
      if ('requestVideoFrameCallback' in v) v.requestVideoFrameCallback(step);
      else requestAnimationFrame(step);
    };
    const step = () => {
      if (run !== this.run || this.state !== 'on') return;
      const now = performance.now() / 1000;
      if (this.busy && now - this.sentAt > 4) return this.stop('Śledzenie dłoni nie odpowiada. Włącz je ponownie.');
      if (!this.busy && v.readyState >= 2 && v.currentTime !== time) {
        time = v.currentTime;
        this.busy = true;
        this.sentAt = now;
        void createImageBitmap(v)
          .then((image) => (run === this.run ? this.post({ type: 'frame', image, t: now }, [image]) : image.close()))
          .catch(() => (this.busy = false));
      }
      next();
    };
    next();
  }
  private result(r: Extract<FromWorker, { type: 'result' }>) {
    this.busy = false;
    if (this.state !== 'on') return;
    const dt = r.t - this.lastT;
    this.lastT = r.t;
    if (dt > 0 && dt < 1) this.fps += (1 / dt - this.fps) * 0.1;
    this.ms += (r.ms - this.ms) * 0.1;
    if (this.dark !== r.dark) {
      this.dark = r.dark;
      this.emit('change');
    }
    this.hands = this.tracker.update(r);
    if (!this.core.frozen) this.engine.update(this.hands);
  }
  stop(error = '') {
    this.run++;
    this.error = error;
    this.engine.release();
    this.tracker.reset();
    this.hands = [];
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.video) this.video.srcObject = null;
    this.busy = false;
    this.fps = 0;
    this.dark = false;
    this.set('off');
  }
  /** Aplikacja w tle: aparat się wyłącza, a po powrocie włącza sam. */
  sleep(on: boolean) {
    if (on && this.active) {
      // okno zgody na aparat też chowa stronę, więc trwającego uruchamiania nie przerywamy
      if (this.state !== 'on') return;
      this.stop();
      this.asleep = true;
    } else if (!on && this.asleep) void this.start();
  }
  tick() {
    this.engine.tick();
  }
}
