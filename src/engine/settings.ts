import { Library } from './library/index.ts';
import { BASE_FX, BASE_LAYER, BASE_PATCH, BASE_PERF, BASE_VIS } from './sound.ts';
import { type MacroId, setMacro } from './macros.ts';
import type { AppState, Fx, KeyValueStorage, Layer, Patch, Perf, Program, SoundSet, Tonal, Vis } from './types.ts';
import { clone, Emitter } from './util.ts';

// Settings Manager: jedno źródło prawdy + trwały zapis + historia zmian zestawu.

export class LocalStorageAdapter implements KeyValueStorage {
  private p: string;

  constructor(prefix = 'fluxora.') {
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

/** Ustawienia aplikacji zapamiętywane osobno od brzmienia. */
const PREFS = [
  'master',
  'quality',
  'guides',
  'latency',
  'density',
  'panel',
  'power',
  'taught',
  'preview',
  'pinVis',
  'welcomeSound',
  'welcomeAnim',
  'sound',
  'uiv',
  'touch',
  'tools'
] as const;
/** Wersja układu interfejsu. Przy zmianie stare rozmiary panelu i kontrolek tracą sens. */
export const UI_VERSION = 3;
const SOUND = ['layers', 'perf', 'fx', 'vis', 'mode', 'rack', 'theme', 'presetId', 'tonal', 'bpm'] as const;
export const MAX_LAYERS = 4;

export class SettingsManager extends Emitter<{ change: string }> {
  private storage: KeyValueStorage;
  readonly lib: Library;
  state: AppState;
  prog!: Program;
  private tm?: ReturnType<typeof setTimeout>;
  private past: SoundSet[] = [];
  private base?: SoundSet;
  private future: SoundSet[] = [];

  constructor(storage: KeyValueStorage, lib: Library) {
    super();
    this.storage = storage;
    this.lib = lib;
    const tonal: Tonal = { root: 9, scale: 'lydian', oct: 3, octs: 2 };
    const old = storage.get<Partial<AppState>>('settings', {});
    const kept = storage.get<SoundSet | null>('sound', null);
    const start =
      kept?.layers?.length && kept.perf && kept.fx && kept.vis
        ? this.complete(kept)
        : this.lib.load(old.presetId && lib.name(old.presetId) ? old.presetId : 'aurora', {
            tonal: { ...tonal, ...old.tonal },
            bpm: old.bpm ?? 104
          })!;
    // Skala i tempo wybrane w starszej wersji są ważniejsze niż te z zestawu.
    if (!kept && old.tonal) Object.assign(start.tonal, old.tonal);
    if (!kept && old.bpm) start.bpm = old.bpm;
    const state = {
      ...start,
      sel: 0,
      master: 0.8,
      metro: false,
      sound: true,
      visual: true,
      hold: false,
      touch: 'glide',
      tools: true,
      guides: true,
      quality: 'auto',
      power: 'auto',
      density: 'standard',
      taught: false,
      preview: true,
      welcomeSound: true,
      welcomeAnim: true,
      pinVis: false,
      panel: 0.52,
      latency: 'auto',
      film: false,
      uiv: UI_VERSION,
      dirty: false
    } as Omit<AppState, 'layer' | 'patch'>;
    Object.defineProperties(state, {
      layer: { enumerable: true, get: () => state.layers[state.sel] ?? state.layers[0] },
      patch: { enumerable: true, get: () => (state.layers[state.sel] ?? state.layers[0]).patch }
    });
    this.state = state as AppState;
    for (const k of PREFS) if (old[k] !== undefined) Object.assign(this.state, { [k]: old[k] });
    if (old.uiv !== UI_VERSION) Object.assign(this.state, { uiv: UI_VERSION, density: 'standard', panel: 0.52 });
    this.base = this.snapshot();
    this.refresh();
  }
  /** Uzupełnia pola, których nie znała wersja zapisująca dane. */
  complete(s: SoundSet): SoundSet {
    return {
      ...s,
      layers: s.layers.slice(0, MAX_LAYERS).map((l) => ({ ...BASE_LAYER, ...l, patch: { ...BASE_PATCH, ...l.patch } })),
      perf: { ...BASE_PERF, ...s.perf },
      fx: { ...BASE_FX, ...s.fx },
      vis: { ...BASE_VIS, ...s.vis }
    };
  }
  title() {
    const s = this.state;
    return this.lib.name(s.presetId) ?? s.layers[0].name + (s.layers.length > 1 ? ` +${s.layers.length - 1}` : '');
  }
  // Niezmienny zestaw (warstwy + sposób gry + skala) przypinany do każdego gestu:
  // warstwy loopera i ścieżki nagrań pamiętają swoje brzmienie.
  private refresh() {
    const s = this.state,
      layers = clone(s.layers);
    this.prog = {
      name: this.title(),
      patch: (layers.find((l) => !l.mute) ?? layers[0]).patch,
      layers,
      perf: clone(s.perf),
      tonal: clone(s.tonal),
      pal: [...s.vis.pal]
    };
  }
  private done(path: string) {
    this.refresh();
    this.emit('change', path);
    this.later();
  }
  get(path: string): unknown {
    return path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], this.state);
  }
  set(path: string, v: unknown) {
    const [a, b] = path.split('.');
    if (b) {
      const g = this.state[a as 'patch' | 'layer' | 'perf' | 'fx' | 'vis' | 'tonal'] as unknown as Record<
        string,
        unknown
      >;
      g[b] = v;
      if (a !== 'tonal') this.state.dirty = true;
    } else Object.assign(this.state, { [a]: v });
    this.done(path);
  }
  /** Wartość domyślna parametru: taka, jaką ma wybrany instrument, tryb, zestaw efektów albo motyw. */
  original(path: string): unknown {
    const [a, b] = path.split('.'),
      s = this.state;
    const src: Record<string, () => object> = {
      patch: () => (s.layer.inst && this.lib.instrument(s.layer.inst) ? this.lib.patch(s.layer.inst) : BASE_PATCH),
      layer: () => BASE_LAYER,
      perf: () => this.lib.perf(s.mode),
      fx: () => (s.rack ? this.lib.fx(s.rack) : BASE_FX),
      vis: () => (s.theme ? this.lib.vis(s.theme) : BASE_VIS)
    };
    if (!b) return { master: 0.8, bpm: this.base?.bpm ?? 104 }[a];
    return (src[a]?.() as Record<string, unknown> | undefined)?.[b];
  }

  /** Czy któryś z parametrów odbiega od wartości domyślnej. */
  changed(ids: readonly string[]) {
    return ids.some((id) => {
      const base = this.original(id);
      const now = this.get(id);
      return base !== undefined && (typeof base === 'number' ? Math.abs(base - (now as number)) > 1e-6 : base !== now);
    });
  }
  /** Przywraca wartości domyślne całej sekcji. Jedno „Cofnij” oddaje wszystkie zmiany. */
  resetGroup(ids: readonly string[]) {
    this.mark();
    for (const id of ids) {
      const base = this.original(id);
      if (base === undefined) continue;
      const [a, b] = id.split('.');
      if (b) Object.assign((this.state as unknown as Record<string, object>)[a], { [b]: base });
      else Object.assign(this.state, { [a]: base });
    }
    this.state.dirty = true;
    this.done('program');
  }

  // --- niezależne wybory ---
  setInstrument(id: string) {
    this.mark();
    const l = this.state.layer;
    Object.assign(l, { inst: id, name: this.lib.instrument(id)?.name ?? id, patch: clone(this.lib.patch(id)) });
    this.state.dirty = true;
    this.done('program');
  }
  /** Jeden instrument zamiast wszystkich warstw (prosty widok). */
  solo(id: string) {
    this.mark();
    const s = this.state;
    const l = this.lib.layer(id);
    Object.assign(s, { layers: [l], sel: 0, presetId: null, dirty: false });
    // Tryby z powolnym narastaniem prawie wyciszają dźwięki uderzane, więc dostają zwykły sposób gry.
    if (s.perf.att > 0.1 && (l.patch.s < 0.2 || l.patch.a < 0.03))
      Object.assign(s, { mode: 'harmonic', perf: this.lib.perf('harmonic') });
    this.base = this.snapshot();
    this.done('program');
  }
  macro(id: MacroId, v: number) {
    setMacro(id, this.state, v);
    this.state.dirty = true;
    this.done('program');
  }
  /** Brzmienie sprzed ręcznych zmian: ostatnio wybrany zestaw lub instrument. */
  restore() {
    if (this.base) this.apply(this.base, true, true);
  }
  setMode(id: string) {
    this.mark();
    Object.assign(this.state, { mode: id, perf: this.lib.perf(id), dirty: true });
    this.done('program');
  }
  setRack(id: string) {
    this.mark();
    Object.assign(this.state, { rack: id, fx: this.lib.fx(id), dirty: true });
    this.done('program');
  }
  setTheme(id: string) {
    this.mark();
    Object.assign(this.state, { theme: id, vis: this.lib.vis(id), pinVis: true });
    this.done('program');
  }
  /** Obraz znów dobierany do zestawu. */
  autoTheme() {
    this.mark();
    const m = this.lib.load(this.state.presetId ?? '', this.state);
    Object.assign(this.state, { pinVis: false }, m ? { vis: m.vis, theme: m.theme } : {});
    this.done('program');
  }
  addLayer(id: string) {
    if (this.state.layers.length >= MAX_LAYERS) return;
    this.mark();
    this.state.layers.push(this.lib.layer(id, { gain: 0.7 }));
    this.state.sel = this.state.layers.length - 1;
    this.state.dirty = true;
    this.done('program');
  }
  removeLayer(i: number) {
    if (this.state.layers.length < 2) return;
    this.mark();
    this.state.layers.splice(i, 1);
    this.state.sel = Math.min(this.state.sel, this.state.layers.length - 1);
    this.state.dirty = true;
    this.done('program');
  }
  select(i: number) {
    this.state.sel = i;
    this.emit('change', 'sel');
  }
  editLayer(i: number, o: Partial<Layer>) {
    Object.assign(this.state.layers[i], o);
    this.state.dirty = true;
    this.done('program');
  }
  /** keepVis: zostaw obraz wybrany ręcznie. */
  apply(p: SoundSet, remember = true, keepVis = false) {
    if (remember) this.mark();
    if (keepVis && this.state.pinVis) p = { ...p, vis: this.state.vis, theme: this.state.theme };
    Object.assign(this.state, clone(this.complete(p)), { dirty: false, sel: 0 });
    this.base = this.snapshot();
    this.done('program');
  }
  snapshot(): SoundSet {
    return clone(Object.fromEntries(SOUND.map((k) => [k, this.state[k]]))) as unknown as SoundSet;
  }

  // --- historia ---
  mark() {
    this.past.push(this.snapshot());
    if (this.past.length > 40) this.past.shift();
    this.future = [];
  }
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
  undo() {
    const p = this.past.pop();
    if (!p) return;
    this.future.push(this.snapshot());
    this.apply(p, false);
  }
  redo() {
    const p = this.future.pop();
    if (!p) return;
    this.past.push(this.snapshot());
    this.apply(p, false);
  }
  private later() {
    clearTimeout(this.tm);
    this.tm = setTimeout(() => {
      this.storage.set('settings', Object.fromEntries(PREFS.map((k) => [k, this.state[k]])));
      this.storage.set('sound', this.snapshot());
    }, 400);
  }
}
export type { Fx, Patch, Perf, Vis };
