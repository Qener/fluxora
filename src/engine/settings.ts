import type { AppState, KeyValueStorage, Program, Snapshot, SoundSet } from './types.ts';
import type { PresetManager } from './presets.ts';
import { Emitter, clone } from './util.ts';
import { MODES } from './presets.ts';
// Settings Manager: jedno źródło prawdy + trwały zapis. Storage można podmienić (np. Capacitor Preferences).

export class LocalStorageAdapter implements KeyValueStorage {
  private p: string;

  constructor(prefix = 'sonicflow.') {
    this.p = prefix;
  }
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem(this.p + k);
      return v ? JSON.parse(v) : d;
    } catch {
      return d;
    }
  }
  set(k: string, v: unknown) {
    try {
      localStorage.setItem(this.p + k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  }
}

/** Klucze zapamiętywane między uruchomieniami. */
const KEEP: (keyof AppState)[] = ['bpm', 'master', 'quality', 'guides', 'tonal', 'latency'];

export class SettingsManager extends Emitter<{ change: string }> {
  private storage: KeyValueStorage;
  private presets: PresetManager;
  state: AppState;
  prog!: Program;
  private tm?: ReturnType<typeof setTimeout>;

  constructor(storage: KeyValueStorage, presets: PresetManager) {
    super();
    this.storage = storage;
    this.presets = presets;
    const s = storage.get<Partial<AppState>>('settings', {});
    this.state = {
      ...presets.load(presets.find(s.presetId) ? s.presetId : 'aurora')!,
      tonal: { root: 9, scale: 'lydian', oct: 3, octs: 2 },
      bpm: 104,
      master: 0.8,
      metro: false,
      sound: true,
      visual: true,
      hold: false,
      guides: true,
      quality: 'auto',
      latency: 'interactive',
      film: false,
      dirty: false
    };
    if (this.state.scale) this.state.tonal.scale = this.state.scale;
    for (const k of KEEP)
      if (s[k] !== undefined)
        Object.assign(this.state, { [k]: k === 'tonal' ? { ...this.state.tonal, ...s.tonal } : s[k] });
    this.refresh();
  }
  title() {
    const s = this.state;
    return this.presets.find(s.presetId)?.name || MODES[s.mode].name;
  }
  // Niezmienny zestaw (głos + skala) przypinany do każdego gestu: warstwy loopera pamiętają swoje brzmienie.
  refresh() {
    this.prog = {
      name: this.title(),
      patch: clone(this.state.patch),
      tonal: clone(this.state.tonal),
      pal: [...this.state.vis.pal]
    };
  }
  set(path: string, v: unknown) {
    const [a, b] = path.split('.');
    if (b) {
      (this.state[a as 'patch' | 'fx' | 'vis' | 'tonal'] as unknown as Record<string, unknown>)[b] = v;
      if (a !== 'tonal') this.state.dirty = true;
    } else Object.assign(this.state, { [a]: v });
    this.refresh();
    this.emit('change', path);
    this.later();
  }
  apply(p: SoundSet & Partial<Pick<AppState, 'tonal' | 'bpm'>>) {
    const { scale, ...r } = clone(p);
    Object.assign(this.state, r, { dirty: false });
    if (scale) this.state.tonal.scale = scale;
    this.refresh();
    this.emit('change', 'program');
    this.later();
  }
  snapshot(): Snapshot {
    const { mode, presetId, patch, fx, vis, tonal, bpm } = this.state;
    return clone({ mode, presetId, patch, fx, vis, tonal, bpm });
  }
  later() {
    clearTimeout(this.tm);
    this.tm = setTimeout(
      () =>
        this.storage.set(
          'settings',
          Object.fromEntries(([...KEEP, 'presetId'] as (keyof AppState)[]).map((k) => [k, this.state[k]]))
        ),
      400
    );
  }
}
