import { SonicCore } from '../engine/core.ts';
import { GestureEngine } from '../engine/gestures.ts';
import { MODES, PRESETS, PresetManager } from '../engine/presets.ts';
import { LocalStorageAdapter, SettingsManager } from '../engine/settings.ts';
import type { ExportFile, QualitySetting, Session, SoundSet, Wave } from '../engine/types.ts';
import { Emitter, pick, rnd } from '../engine/util.ts';
import { VisualEngine } from '../engine/visual.ts';
import { type SavedFile, keepAwake, saveFile, shareFile } from '../platform/native.ts';

// Sterownik aplikacji: łączy silnik z interfejsem React. Komponenty tylko rysują jego stan i wołają metody.

export type TabId = 'presets' | 'studio' | 'mode' | 'sound' | 'fx' | 'vis' | 'looper' | 'device';

export class AppController extends Emitter<{ change: void; frame: void }> {
  readonly presets: PresetManager;
  readonly settings: SettingsManager;
  readonly visual: VisualEngine;
  readonly core: SonicCore;
  readonly gestures: GestureEngine;
  private readonly small: boolean;

  started = false;
  open = false;
  clean = false;
  relax = false;
  tab: TabId = 'presets';
  /** Sesja otwarta w Studio; null = lista nagrań. */
  view: Session | null = null;
  toastText = '';
  saved: SavedFile | null = null;
  saving: { name: string; p: number } | null = null;
  private toastTimer?: ReturnType<typeof setTimeout>;

  constructor(canvas: HTMLCanvasElement, stage: HTMLElement) {
    super();
    this.small = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer: coarse)').matches;
    const storage = new LocalStorageAdapter();
    this.presets = new PresetManager(storage);
    this.settings = new SettingsManager(storage, this.presets);
    this.visual = new VisualEngine(canvas, this.small);
    this.visual.quality(this.settings.state.quality, this.small);
    this.core = new SonicCore(this.settings, this.visual, storage);
    this.gestures = new GestureEngine(stage);

    this.core.onFreeze = () => this.gestures.releaseAll();
    this.gestures.on('gesture', (g) => {
      if (this.core.frozen && g.type !== 'up') {
        if (g.type === 'down') this.toast('Pauza. Wznów nagranie, aby grać dalej');
        return;
      }
      this.core.input({ ...g, src: 'live' });
    });
    const changed = () => this.emit('change');
    this.settings.on('change', changed);
    this.core.looper.on('change', changed);
    this.core.studio
      .on('change', () => {
        const s = this.core.studio;
        if (this.view && !s.list.includes(this.view)) this.view = null;
        keepAwake(this.started && (s.mode !== 'idle' || s.player.state === 'play' || this.core.auto.on));
        changed();
      })
      .on('progress', changed)
      .on('film', (ok) => this.toast(ok ? 'Film gotowy w Studio' : 'Filmowanie przerwane'));

    document.addEventListener('visibilitychange', () => this.onVisibility());
    addEventListener('blur', () => this.gestures.releaseAll());
    this.core.auto.start(); // ekran startowy: gra sam obraz
    const loop = (now: number) => {
      this.gestures.tick(now);
      const a = this.core.audio;
      const idle = { rms: 0.35, low: 0.3, mid: 0.3, high: 0.2 };
      this.visual.frame(now, a ? (this.settings.state.sound ? a.fx.levels() : null) : idle, this.core.transport.bpm);
      this.emit('frame');
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  get state() {
    return this.settings.state;
  }
  get studio() {
    return this.core.studio;
  }

  private onVisibility() {
    const ac = this.core.audio?.ac as AudioContext | undefined;
    if (document.hidden) {
      this.gestures.releaseAll();
      this.studio.pause();
      ac?.suspend();
    } else this.core.resume();
  }
  start() {
    this.core.auto.stop();
    this.core.startAudio();
    this.started = true;
    this.emit('change');
  }
  toast(text: string) {
    this.toastText = text;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastText = '';
      this.emit('change');
    }, 2800);
    this.emit('change');
  }

  // --- nawigacja ---
  show(tab: TabId) {
    this.tab = tab;
    this.open = true;
    this.emit('change');
  }
  close() {
    this.open = false;
    this.emit('change');
  }
  toggle(tab: TabId) {
    if (this.open && this.tab === tab) this.close();
    else this.show(tab);
  }
  openSession(s: Session | null) {
    this.view = s;
    this.emit('change');
  }
  setClean(on: boolean) {
    this.clean = on;
    if (on) this.open = false;
    else this.relax = false;
    this.emit('change');
  }
  /** Przycisk „wstecz" w Androidzie. Zwraca true, jeśli było co zamknąć. */
  back(): boolean {
    if (this.clean) this.setClean(false);
    else if (this.open && this.tab === 'studio' && this.view) this.openSession(null);
    else if (this.open) this.close();
    else return false;
    return true;
  }

  // --- brzmienie ---
  soundName() {
    return this.settings.title();
  }
  quality(q: QualitySetting) {
    this.visual.quality(q, this.small);
    this.settings.set('quality', q);
  }
  hold(on: boolean) {
    this.gestures.hold = on;
    if (!on) this.gestures.releaseHeld();
    this.settings.set('hold', on);
  }
  savePreset(name: string) {
    const p = this.presets.save(name.trim() || 'Moje brzmienie', this.state);
    this.settings.apply(this.presets.load(p.id)!);
    this.toast(p.kept ? `Zapisano „${p.name}”` : 'Nie udało się zapisać presetu w pamięci aplikacji');
  }
  removePreset(id: string) {
    this.presets.remove(id);
    if (this.state.presetId === id) this.state.presetId = null;
    this.emit('change');
  }
  /** Brzmienie do podmiany na ścieżce: id presetu albo „m:tryb". */
  soundSet(key: string): (SoundSet & { name: string }) | null {
    if (!key) return null;
    if (key.startsWith('m:')) {
      const mode = key.slice(2);
      return { ...this.presets.fromMode(mode), name: 'Tryb ' + MODES[mode].name };
    }
    const set = this.presets.load(key);
    return set && { ...set, name: this.presets.find(key)!.name };
  }
  /** Losowanie w bezpiecznych zakresach: wynik zawsze nadaje się do grania. */
  mutate() {
    const b = this.presets.load(pick(PRESETS).id)!;
    const o = this.presets.load(pick(PRESETS).id)!;
    const waves: Wave[] = ['sine', 'triangle', 'sawtooth', 'square'];
    const p = b.patch;
    Object.assign(p, {
      o1: pick(waves),
      o2: pick(waves),
      l2: rnd(0.1, 0.7),
      s2: pick([0, 0, 7, 12, -12]),
      d2: rnd(2, 18),
      fmI: Math.random() < 0.5 ? rnd(0.1, 1.2) : 0,
      fmR: pick([0.5, 1, 1.5, 2, 3, 3.5]),
      cut: 400 * 10 ** rnd(0, 1),
      res: rnd(0.5, 8),
      lfoR: rnd(0.1, 6),
      lfoF: rnd(0, 1.4),
      vibD: rnd(0, 14)
    });
    if (!p.gate) Object.assign(p, { a: 0.005 * 60 ** rnd(), r: rnd(0.3, 3) });
    Object.assign(b.fx, {
      rev: rnd(0.1, 0.6),
      revT: rnd(1, 6),
      delay: rnd(0, 0.45),
      echo: rnd(0, 0.4),
      chorus: rnd(0, 0.8),
      drive: rnd(0, 0.35)
    });
    b.vis = {
      ...o.vis,
      curl: rnd(2, 38),
      size: rnd(0.6, 2.2),
      sym: pick([1, 1, 1, 2, 3, 6]),
      wave: rnd(0.2, 1.8),
      part: rnd(0.1, 1.2)
    };
    b.presetId = null;
    this.settings.apply(b);
    this.state.dirty = true;
    this.emit('change');
  }

  // --- granie i nagrywanie ---
  loop() {
    this.core.startAudio();
    const l = this.core.looper;
    l.toggle();
    const tip = {
      armed: 'Zagraj: pętla zacznie się nagrywać z pierwszym dotykiem',
      over: 'Dogrywasz kolejną warstwę pętli',
      play: 'Pętla gra',
      empty: 'Looper wyłączony',
      rec: '',
      stop: ''
    }[l.state];
    if (tip) this.toast(tip);
  }
  autoplay() {
    this.core.startAudio();
    const a = this.core.auto;
    if (a.on) a.stop();
    else a.start();
    keepAwake(a.on);
    this.toast(a.on ? 'Auto gra. Możesz grać razem z nim' : 'Auto wyłączone');
  }
  startRelax() {
    this.core.startAudio();
    this.settings.apply(this.presets.load(pick(['zen', 'dream', 'ocean']))!);
    this.settings.set('bpm', 60);
    this.core.auto.start(true);
    keepAwake(true);
    this.relax = true;
    this.setClean(true);
  }
  async record() {
    this.core.startAudio();
    const s = this.studio;
    if (s.recording) return this.finish();
    if (s.mode === 'idle' && (await s.record()))
      this.toast(s.filming ? 'Nagrywam dźwięk, gesty i film' : 'Nagrywam dźwięk i gesty');
  }
  async finish() {
    const over = this.studio.mode === 'over';
    const s = await this.studio.stop();
    if (!s) return;
    this.view = s;
    this.show('studio');
    if (over) this.toast('Warstwa dodana');
  }
  playPause() {
    const s = this.studio;
    const p = s.player;
    if (s.recording || s.mode === 'film') return s.paused ? s.resume() : s.pause();
    if (p.s) return p.state === 'play' ? p.pause() : p.play();
  }
  playSession(s: Session) {
    this.core.startAudio();
    if (this.studio.mode !== 'idle') return;
    const p = this.studio.player;
    if (p.s === s && p.state === 'play') return p.pause();
    p.load(s);
    p.play();
  }
  loopSession(s: Session) {
    const p = this.studio.player;
    p.load(s);
    p.loop = !p.loop;
    this.emit('change');
  }
  seek(s: Session, f: number) {
    if (this.studio.mode !== 'idle') return;
    const p = this.studio.player;
    p.load(s);
    if (p.state === 'stop') p.state = 'pause';
    p.seek(f * s.dur);
    this.emit('change');
  }
  overdub(s: Session) {
    this.core.startAudio();
    if (this.studio.mode !== 'idle') return;
    this.studio.overdub(s);
    this.close();
    this.toast('Dogrywasz warstwę bieżącym brzmieniem');
  }
  makeFilm(s: Session) {
    this.core.startAudio();
    if (this.studio.makeFilm(s)) this.close();
    else this.toast('Ten telefon nie nagra filmu z aplikacji');
  }
  async importSession(file: File) {
    try {
      this.openSession(await this.studio.importSession(await file.text()));
    } catch {
      this.toast('To nie jest plik sesji Sonic Flow');
    }
  }

  // --- zapis w pamięci telefonu ---
  async export(make: () => Promise<ExportFile> | ExportFile) {
    if (this.saving || this.studio.busy) return;
    try {
      const f = await make();
      this.saving = { name: f.filename, p: 0 };
      this.emit('change');
      this.saved = await saveFile(f, (p) => {
        if (this.saving) this.saving.p = p;
        this.emit('change');
      });
      this.toast(`Zapisano: ${this.saved.place}`);
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      this.toast(m === 'cancelled' ? 'Zapis anulowany' : 'Nie udało się zapisać pliku');
    } finally {
      this.saving = null;
      this.emit('change');
    }
  }
  share() {
    if (this.saved) shareFile(this.saved).catch(() => this.toast('Nie udało się udostępnić pliku'));
  }
}
