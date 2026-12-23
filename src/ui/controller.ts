import { Audition } from '../engine/audition.ts';
import { PHRASES } from '../engine/preview.ts';
import { makeSample, PREFIX, SAMPLES } from '../engine/samples.ts';
import { FluxoraCore } from '../engine/core.ts';
import { GestureEngine } from '../engine/gestures.ts';
import { autoLevel, generate, type LockId, randomName, type StyleId, tame } from '../engine/generator.ts';
import { allGroups, MOODS } from '../engine/library/moods.ts';
import { INSTRUMENTS, Library, MASTERS, MODES, RACKS, THEMES } from '../engine/library/index.ts';
import { BASE_PATCH } from '../engine/sound.ts';
import { LocalStorageAdapter, SettingsManager } from '../engine/settings.ts';
import type {
  ExportFile,
  Instrument,
  KeyValueStorage,
  SoundSet,
  ModSlot,
  Power,
  QualitySetting,
  Session,
  TouchMode
} from '../engine/types.ts';
import type { LoopOptions } from '../engine/looper.ts';
import type { MenuState } from './controls.tsx';
import { homeOf, tabDef, type TabId } from './nav.ts';
import { Updates } from '../engine/update.ts';
import { gpuCap } from '../engine/gpu.ts';
import type { Tier } from '../engine/device.ts';
import { updater } from '../platform/native.ts';
import { Remote } from './remote.ts';
import { Shelf } from './shelf.ts';
import { HelpSystem, type Topic } from '../help/system.ts';
import type { HelpId } from '../help/content.ts';
import { clamp, Emitter, pick } from '../engine/util.ts';
import { VisualEngine } from '../engine/visual.ts';
import { WelcomeSound } from '../engine/welcome-sound.ts';
import type { Action, SideId } from '../motion/config.ts';
import type { Device as PadDevice } from '../motion/devices.ts';
import {
  type ExitInfo,
  type SavedFile,
  bluetooth,
  deviceAudio,
  exitInfo,
  handPlatform,
  keepAwake,
  refreshRate,
  saveFile,
  shareFile,
  welcomeFocus
} from '../platform/native.ts';

// Sterownik aplikacji: łączy silnik z interfejsem React. Komponenty tylko rysują jego stan i wołają metody.

/** Sposoby gry palcem: nazwa i podpowiedź. */
export const TOUCH: Record<TouchMode, [string, string]> = {
  glide: ['Płynnie', 'Palec ślizga się między nutami'],
  notes: ['Każda nuta', 'Przesuwając palcem, zagrasz każdą nutę osobno'],
  latch: ['Do dotknięcia', 'Nuta gra, dopóki nie dotkniesz ekranu ponownie']
};

export class AppController extends Emitter<{ change: void; frame: void }> {
  readonly lib: Library;
  readonly settings: SettingsManager;
  readonly visual: VisualEngine;
  readonly core: FluxoraCore;
  readonly gestures: GestureEngine;
  readonly help: HelpSystem;
  readonly audition: Audition;
  /** Ulubione i ostatnio używane brzmienia. */
  readonly shelf: Shelf;
  private readonly storage: KeyValueStorage;
  readonly welcome = new WelcomeSound(welcomeFocus);
  /** Brzmienie sprzed ostatniej zmiany, do porównania „Przed”. */
  before: SoundSet | null = null;
  private settled!: SoundSet;
  private settle?: ReturnType<typeof setTimeout>;
  private fingers = new Set<string>();
  private readonly small: boolean;

  started = false;
  open = false;
  /** Panel powiększony na cały ekran. Zwykle zajmuje dolną część i widać pole gry. */
  full = false;
  /** Centrum nawigacji. */
  nav = false;
  clean = false;
  relax = false;
  tab: TabId = 'library';
  /** Ostatnio otwarta strona Motion: klawisz na dole wraca do niej. */
  private motionTab: TabId = 'pads';
  /** Funkcja z wyszukiwarki, do której strona ma się przewinąć. */
  target: string | null = null;
  mood = MOODS[0].id;
  /** Co pokazuje biblioteka. */
  kind: 'all' | 'sets' | 'inst' = 'all';
  /** Krok kreatora i wybrana rodzina instrumentów („Moje” = sample). */
  step = 0;
  family: string | null = null;
  loadingSample = false;
  /** Trwające nagranie z mikrofonu: chwila startu w ms. */
  micFrom: number | null = null;
  private mic: MediaRecorder | null = null;
  /** Krok samouczka; null = wyłączony. */
  tutor: number | null = null;
  tutorDone = false;
  /** Otwarta lista wyboru. */
  menu: MenuState | null = null;
  private tutorTimer?: ReturnType<typeof setTimeout>;
  private tutorFrom = new Map<string, { x: number; y: number }>();
  /** Parametr otwarty do wpisania wartości. */
  editing: string | null = null;
  /** Ustawienia generatora. */
  style: StyleId = 'harmonic';
  amount = 0.5;
  locks = new Set<string>();
  rolling = false;
  rollName = '';
  /** Sesja otwarta w Studio; null = lista nagrań. */
  view: Session | null = null;
  toastText = '';
  saved: SavedFile | null = null;
  saving: { name: string; p: number } | null = null;
  /** Powód ostatniego zamknięcia według systemu Android. */
  exit: ExitInfo | null = null;
  private toastTimer?: ReturnType<typeof setTimeout>;
  /** Kontroler wybrany w panelu Motion. */
  hand: SideId = 'L';
  readonly hasBluetooth: boolean;
  private motionTimer?: ReturnType<typeof setTimeout>;

  /** Aplikacja na telewizorze. */
  readonly tv: boolean;
  /** Sterowanie klawiszami: pilot albo klawiatura. */
  keys = false;
  /** Strzałki chodzą po paskach zamiast grać. */
  bars = false;
  readonly remote: Remote;
  /** Nowa wersja z GitHuba. */
  readonly updates: Updates;
  /** Najwyższy poziom obrazu, na jaki pozwala układ graficzny. */
  gpu: Tier = 3;
  private exitBy = 0;

  constructor(canvas: HTMLCanvasElement, stage: HTMLElement, tv = false) {
    super();
    this.tv = tv;
    this.small = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer: coarse)').matches;
    const storage = (this.storage = new LocalStorageAdapter());
    this.shelf = new Shelf(storage);
    this.lib = new Library(storage);
    this.settings = new SettingsManager(storage, this.lib);
    if (tv && !storage.get('tv', false)) {
      storage.set('tv', true);
      this.settings.set('density', 'large');
    }
    this.visual = new VisualEngine(canvas, this.small);
    this.gpu = gpuCap(this.visual.renderer, (navigator as { deviceMemory?: number }).deviceMemory);
    this.core = new FluxoraCore(this.settings, this.visual, storage);
    const { device, motion, air } = this.core;
    air.use(handPlatform);
    const radio = bluetooth();
    this.hasBluetooth = radio !== null;
    if (radio) motion.use(radio);
    this.core.busy = () =>
      this.fingers.size > 0 ||
      motion.engine.any ||
      air.active ||
      ['waiting', 'playing'].includes(this.welcome.state) ||
      this.micFrom !== null;
    this.visual.onSlow = () => {
      if (this.state.quality === 'auto') device.slowVisual();
    };
    let shown = -1;
    device.onChange = () => {
      // obraz zwalnia sam z siebie, więc poziom z urządzenia może go tylko zmienić, gdy naprawdę jest inny
      // telewizor ma duży ekran i słaby układ graficzny, więc nie dostaje najwyższego poziomu
      const level = Math.min(device.visual, tv ? 2 : 3, this.gpu);
      if (shown === level) return;
      shown = level;
      document.body.classList.toggle('lite', shown < 3);
      this.visual.quality(this.state.quality, this.small, shown, device.nano);
      refreshRate(shown > 2);
    };
    device.onChange();
    device.alive(!document.hidden);
    addEventListener('pagehide', () => device.alive(false));
    void exitInfo().then((e) => {
      this.exit = e;
      // zamknięcie całego procesu widzi tylko system: strona mogła nie zdążyć nic zapisać
      if (e?.renderer && !device.crashed) device.crash();
      device.onChange?.();
    });
    this.gestures = new GestureEngine(stage);
    this.gestures.hold = this.state.hold;
    this.applyTouch();

    this.core.onFreeze = () => this.gestures.releaseAll();
    this.gestures.on('gesture', (g) => {
      if (this.core.frozen && g.type !== 'up') {
        if (g.type === 'down') this.toast('Pauza. Wznów nagranie, aby grać dalej');
        return;
      }
      if (g.type === 'up') this.fingers.delete(g.id);
      else this.fingers.add(g.id);
      if (g.type === 'down') {
        this.audition.stop();
        this.welcome.fade(0.12);
      }
      this.core.play({ ...g, src: 'live' });
      this.watchTutor(g);
    });
    const changed = () => this.emit('change');
    this.help = new HelpSystem(this.settings);
    this.help.on('change', changed);
    this.audition = new Audition(this.core);
    this.settled = this.settings.snapshot();
    void SAMPLES.open().then(changed);
    this.settings.on('change', (what) => {
      if (this.tutor === 3 && what === 'program') this.passTutor();
      if (
        this.tutor === 4 &&
        this.open &&
        tabDef(this.tab).module === 'create' &&
        /^(patch|layer|perf|fx|program)/.test(what)
      )
        this.passTutor();
      this.touched(what);
      changed();
    });
    this.core.looper.on('change', changed);
    // skanowanie i siła sygnału zmieniają się wiele razy na sekundę, a menu wystarczy odświeżyć kilka
    motion.on('change', () => {
      this.motionTimer ??= setTimeout(() => {
        this.motionTimer = undefined;
        this.awake();
        changed();
      }, 120);
    });
    air.on('change', () => {
      this.awake();
      changed();
    });
    motion.on('lost', (name) => this.toast(`Utracono połączenie: ${name}. Łączę ponownie`));
    motion.on('action', ({ action, side }) => this.motionAction(action, side));
    motion.on('custom', (name) => this.toast(name));
    this.core.zones.on('change', changed);
    this.core.zones.on('action', (a) => this.motionAction(a, this.hand));
    motion.on('always', ({ side, on }) =>
      this.toast(`${side === 'L' ? 'Lewy' : 'Prawy'} kontroler: zawsze włączony ${on ? 'WŁ.' : 'WYŁ.'}`)
    );
    this.core.studio
      .on('change', () => {
        const s = this.core.studio;
        if (this.view && !s.list.includes(this.view)) this.view = null;
        this.awake();
        changed();
      })
      .on('progress', changed)
      .on('film', (ok) => this.toast(ok ? 'Film gotowy w Studio' : 'Filmowanie przerwane'));

    document.addEventListener('visibilitychange', () => this.onVisibility());
    addEventListener('blur', () => this.gestures.releaseAll());
    this.remote = new Remote(this);
    this.updates = new Updates(storage, 0, __APP_BETA__);
    this.updates.on('change', changed);
    if (updater) {
      void updater.addListener('progress', ({ p }) => this.updates.downloading(Math.max(0, p) / 100));
      void updater.current().then(({ code }) => {
        this.updates.code = code;
        // po starcie, żeby nie spowalniać pierwszych sekund grania
        setTimeout(
          () =>
            void this.updates
              .quiet()
              .then((r) => r && this.toast(`Jest nowa wersja ${r.version}. Ustawienia → Aplikacja`)),
          8000
        );
      });
    }
    if (tv) this.remote.use(true);
    let warm = 0;
    let drawn = 0;
    const loop = (now: number) => {
      requestAnimationFrame(loop);
      // pod ekranem startowym symulacja stoi; jedna klatka przygotowuje tekstury, żeby wejście było płynne
      if (!this.started && ++warm !== 60) return;
      this.gestures.tick(now);
      this.audition.tick();
      if (this.keys) this.remote.point.tick(now);
      const a = this.core.audio;
      const idle = { rms: 0.35, low: 0.3, mid: 0.3, high: 0.2 };
      this.visual.frame(now, a ? (this.settings.state.sound ? a.fx.levels() : null) : idle, this.core.transport.bpm);
      // podpisy i liczniki nie muszą odświeżać się częściej niż obraz
      if (this.visual.gap && now - drawn < this.visual.gap - 3) return;
      drawn = now;
      this.emit('frame');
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
    this.core.device.alive(!document.hidden);
    const { engine, devices } = this.core.motion;
    engine.pause(document.hidden || this.core.frozen);
    devices.sleep(document.hidden);
    this.core.air.sleep(document.hidden);
    if (document.hidden) {
      this.remote.quiet();
      this.gestures.releaseAll();
      this.studio.pause();
      ac?.suspend();
    } else this.core.resume();
  }
  start() {
    if (this.started) return;
    this.welcome.enter();
    this.core.startAudio();
    this.started = true;
    void this.core.motion.devices.resume();
    if (this.state.welcomeAnim) this.splash();
    if (!this.state.sound) this.toast('Dźwięk jest wyłączony. Włączysz go w Ustawieniach');
    if (!this.state.taught) this.startTutor();
    else if (this.tv) this.toast('Strzałki przesuwają punkt, OK gra, Wstecz otwiera przyciski');
    this.emit('change');
  }
  /** Fala z przycisku Play przechodzi w płyn. Sam obraz: bez dźwięku, nagrania i loopera. */
  private splash() {
    const { mapping, visual, settings } = this.core;
    const at = (k: number, u: number) => {
      const w = k * 2.1 + u * 2.4;
      return { x: 0.5 + Math.cos(w) * u * 0.42, y: 0.34 + Math.sin(w) * u * 0.3, speed: 0.7, swirl: 0.5 * u, press: 0 };
    };
    const send = (type: 'down' | 'move', u: number) => {
      for (let k = 0; k < 3; k++) {
        const g = { type, id: 'W' + k, src: 'play' as const, finger: k, ...at(k, u) };
        const m = mapping.map(g, settings.prog);
        if (type === 'down') visual.down(g.id, g, m, settings.prog);
        else visual.move(g.id, g, m);
      }
    };
    const t0 = performance.now();
    send('down', 0.05);
    const run = () => {
      const u = (performance.now() - t0) / 650;
      if (u < 1) {
        send('move', 0.05 + u * 0.95);
        requestAnimationFrame(run);
      } else for (let k = 0; k < 3; k++) visual.up('W' + k);
    };
    requestAnimationFrame(run);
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

  // --- samouczek ---
  startTutor() {
    this.tutorFrom.clear();
    this.tutor = 0;
    this.toastText = '';
    this.tutorDone = false;
    this.close();
  }
  endTutor() {
    clearTimeout(this.tutorTimer);
    this.tutor = null;
    this.settings.set('taught', true);
  }
  nextTutor() {
    clearTimeout(this.tutorTimer);
    if (this.tutor === null) return;
    this.tutorDone = false;
    this.tutorFrom.clear();
    this.tutor++;
    // mysz ma jeden wskaźnik, więc krok z drugim palcem nie ma sensu
    if (this.tutor === 2 && (this.keys || !navigator.maxTouchPoints)) this.tutor++;
    if (this.tutor >= 6) return this.endTutor();
    if (this.tutor === 3 || this.tutor === 5) this.open = false;
    this.emit('change');
  }
  private passTutor() {
    if (this.tutorDone) return;
    this.tutorDone = true;
    this.tutorTimer = setTimeout(() => this.nextTutor(), 1300);
    this.emit('change');
  }
  private watchTutor(g: { type: string; id: string; x: number; y: number }) {
    if (this.tutor === null || this.tutor > 2 || this.tutorDone) return;
    if (g.type === 'up') return void this.tutorFrom.delete(g.id);
    const from = this.tutorFrom.get(g.id);
    if (!from) this.tutorFrom.set(g.id, { x: g.x, y: g.y });
    if (this.tutor === 2) {
      if (this.tutorFrom.size > 1) this.passTutor();
    } else if (from && (this.tutor === 0 ? Math.abs(g.x - from.x) > 0.3 : Math.abs(g.y - from.y) > 0.2))
      this.passTutor();
  }

  /** Opis telefonu i ostatniej awarii do wysłania twórcy. Bez nagrań i danych osobistych. */
  async report() {
    const d = this.core.device.info;
    const ac = this.core.audio?.ac as AudioContext | undefined;
    const a = await deviceAudio();
    return [
      `FLUXORA ${__APP_VERSION__}`,
      `Telefon: ${a?.model ?? navigator.userAgent}`,
      `WebView: ${a?.webView ?? '-'}, rdzenie: ${navigator.hardwareConcurrency}, pamięć: ${(navigator as { deviceMemory?: number }).deviceMemory ?? '-'} GB, limit obrazu: ${this.gpu}, ekran: ${innerWidth}x${innerHeight} @${devicePixelRatio}`,
      `Grafika: ${this.visual.renderer}, jakość: ${this.visual.q}, odstęp: ${this.visual.gap}`,
      `Pomiar: ${d.bench}, poziom: dźwięk ${d.audio}, obraz ${d.visual}, najwyższy ${d.top}`,
      `Bufor: ${ac ? Math.round((ac.baseLatency + (ac.outputLatency || 0)) * 1000) : '-'} ms, zacięcia: ${this.core.watch.total}`,
      `Awarie: ${d.crashes}, ostatnie zamknięcie: ${this.exit?.text || '-'}`
    ].join('\n');
  }
  /** Pobiera znalezioną wersję i otwiera systemowe okno instalacji. */
  async update() {
    const u = this.updates;
    const r = u.found;
    if (!updater || !r) return;
    try {
      if (u.state !== 'ready') {
        u.downloading(0);
        await updater.download({ url: r.url, sha256: r.sha256, code: r.code });
        u.done(true);
      }
      if (!(await updater.current()).allowed) {
        this.toast('Zezwól FLUXORA na instalowanie aplikacji i wróć tutaj');
        await updater.allow();
        return;
      }
      await updater.install();
    } catch (e) {
      u.done(false, (e as Error).message);
    }
  }
  async copyReport() {
    const text = await this.report();
    try {
      await navigator.clipboard.writeText(text);
      this.toast('Skopiowano. Wklej w wiadomości');
    } catch {
      this.toast('Nie udało się skopiować');
    }
  }

  // --- nawigacja ---
  openMenu(m: MenuState | null) {
    this.menu = m;
    this.emit('change');
  }
  goStep(n: number) {
    this.step = clamp(n, 0, 5);
    this.emit('change');
  }
  setFamily(f: string) {
    this.family = f;
    this.emit('change');
  }
  /** Nagrywa sampel mikrofonem; drugie dotknięcie kończy. Dźwięk aplikacji na ten czas milknie. */
  async recordSample() {
    if (this.mic) return this.mic.stop();
    if (this.loadingSample || this.micFrom !== null) return;
    this.core.startAudio();
    this.audition.stop();
    this.micFrom = 0;
    this.emit('change');
    let stream: MediaStream | null = null;
    const done = () => {
      stream?.getTracks().forEach((t) => t.stop());
      this.mic = null;
      this.micFrom = null;
      this.core.audio?.hush(false);
      this.core.render();
      this.emit('change');
    };
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      const rec = (this.mic = new MediaRecorder(stream));
      const parts: Blob[] = [];
      rec.ondataavailable = (e) => void parts.push(e.data);
      rec.onstop = () => {
        clearTimeout(limit);
        done();
        const n = SAMPLES.list.filter((s) => s.name.startsWith('Mikrofon')).length + 1;
        void this.loadSample(new File(parts, `Mikrofon ${n}`, { type: rec.mimeType }));
      };
      const limit = setTimeout(() => rec.state === 'recording' && rec.stop(), 30000);
      this.core.audio?.hush(true);
      this.core.looper.stop();
      rec.start();
      this.micFrom = performance.now();
      this.emit('change');
    } catch (e) {
      done();
      const n = e instanceof Error ? e.name : '';
      this.toast(
        n === 'NotAllowedError'
          ? 'Brak zgody na mikrofon. Włącz ją w ustawieniach telefonu'
          : n === 'NotFoundError'
            ? 'Nie widzę mikrofonu'
            : 'Mikrofon jest teraz niedostępny'
      );
    }
  }
  /** Wczytuje plik audio, robi z niego instrument i od razu go gra. */
  async loadSample(file: File) {
    this.core.startAudio();
    const ac = this.core.audio?.ac as AudioContext | undefined;
    if (!ac || this.loadingSample) return;
    if (file.size > 60e6) return this.toast('Plik jest za duży. Wybierz krótszy fragment, do 60 MB');
    this.loadingSample = true;
    this.emit('change');
    try {
      const b = await ac.decodeAudioData(await file.arrayBuffer());
      const ch = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i));
      const s = await SAMPLES.put(
        makeSample(
          file.name
            .replace(/\.[^.]+$/, '')
            .replace(/[_-]+/g, ' ')
            .trim() || 'Mój sampel',
          ch,
          b.sampleRate
        )
      );
      this.settings.solo(PREFIX + s.id);
      this.toast(
        !SAMPLES.kept
          ? 'Sampel gra, ale zniknie po zamknięciu'
          : b.duration > 30
            ? 'Wczytano pierwsze 30 sekund'
            : 'Wczytano. Teraz wybierz fragment'
      );
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      this.toast(
        m === 'cisza'
          ? 'W tym pliku jest cisza'
          : m === 'za krótki'
            ? 'Ten dźwięk jest za krótki'
            : 'Nie umiem odczytać tego pliku. Spróbuj MP3, WAV albo M4A'
      );
    } finally {
      this.loadingSample = false;
      this.emit('change');
    }
  }
  async renameSample(id: string, name: string) {
    const s = SAMPLES.map.get(id);
    if (!s || !name.trim()) return;
    s.name = name.trim().slice(0, 28);
    await SAMPLES.put(s);
    this.state.layers.forEach((l, i) => l.patch.smp === id && this.settings.editLayer(i, { name: s.name }));
    this.emit('change');
  }
  async removeSample(id: string) {
    await SAMPLES.remove(id);
    if (this.state.layers.some((l) => l.patch.smp === id)) this.settings.solo('fortepian');
    this.emit('change');
  }
  setMood(id: string) {
    this.mood = id;
    this.emit('change');
  }
  surprise() {
    this.style = MOODS.find((m) => m.id === this.mood)?.style ?? 'random';
    this.amount = 1;
    this.locks.clear();
    return this.roll();
  }
  /** Otwiera stronę nad polem gry. `target` to funkcja, do której strona się przewinie. */
  show(tab: TabId, target: string | null = null) {
    this.tab = tab;
    if (tabDef(tab).module === 'motion') this.motionTab = tab;
    // pilot nie gra pod otwartym panelem, a z kanapy lepiej widać duży
    if (!this.open) this.full = this.tv;
    this.target = target;
    this.open = true;
    this.nav = this.bars = false;
    if (this.clean) this.setClean(false);
    this.emit('change');
  }
  close() {
    this.open = false;
    this.audition.stop();
    this.emit('change');
  }
  /** Czy otwarta strona należy do tego klawisza dolnego paska. Efekty to jedna strona, reszta to całe moduły. */
  at(tab: TabId) {
    const { module } = tabDef(tab);
    return this.open && (tab === homeOf(module) ? tabDef(this.tab).module === module : this.tab === tab);
  }
  /** Klawisz dolnego paska: otwiera panel, a drugie dotknięcie go chowa. */
  toggle(tab: TabId) {
    if (this.at(tab)) this.close();
    else this.show(tab === 'pads' ? this.motionTab : tab);
  }
  expand(on: boolean) {
    this.full = on;
    this.emit('change');
  }
  setBars(on: boolean) {
    this.bars = on;
    this.emit('change');
  }
  setKeys(on: boolean) {
    this.keys = on;
    this.bars = false;
    this.emit('change');
  }
  setNav(on: boolean) {
    this.nav = on;
    this.bars = false;
    if (on) this.open = false;
    this.emit('change');
  }
  openSession(s: Session | null) {
    this.view = s;
    this.emit('change');
  }
  setClean(on: boolean) {
    this.clean = on;
    this.nav = false;
    if (on) this.open = false;
    else this.relax = false;
    this.emit('change');
  }
  /** Przycisk „wstecz" w Androidzie. Zwraca true, jeśli było co zamknąć. */
  back(): boolean {
    if (this.help.topic) this.help.close();
    else if (this.help.manual) this.help.showManual(false);
    else if (this.menu) this.openMenu(null);
    else if (this.editing) this.edit(null);
    else if (this.pad) this.openPad(null);
    else if (this.zoneEdit) this.editZones(false);
    else if (this.nav) this.setNav(false);
    else if (this.clean) this.setClean(false);
    else if (this.open && this.tab === 'studio' && this.view) this.openSession(null);
    else if (this.open) this.close();
    else if (!this.keys || !this.started) return false;
    else if (this.bars) {
      this.setBars(false);
      this.exitBy = performance.now() + 2800;
      if (this.tv) this.toast('Wstecz jeszcze raz zamyka aplikację');
    } else if (this.tv && performance.now() < this.exitBy) return false;
    else this.setBars(true);
    return true;
  }

  // --- brzmienie ---
  /** Wysokość panelu jako część ekranu. */
  resizePanel(f: number, keep = false) {
    this.state.panel = clamp(f, 0.36, 0.86);
    document.documentElement.style.setProperty('--ph', this.state.panel * 100 + '%');
    if (keep) this.settings.set('panel', this.state.panel);
  }
  quality(q: QualitySetting) {
    const { visual, nano } = this.core.device;
    this.visual.quality(q, this.small, Math.min(visual, this.tv ? 2 : 3, this.gpu), nano);
    this.settings.set('quality', q);
  }
  private applyTouch() {
    const m = this.state.touch;
    this.gestures.latch = m === 'latch';
    this.core.fingerNotes = m === 'notes';
  }
  /** Jak gra palec. Zmiana puszcza nuty zostawione przez poprzedni sposób. */
  setTouch(m: TouchMode) {
    if (m === this.state.touch) return;
    this.gestures.releaseHeld();
    this.settings.set('touch', m);
    this.applyTouch();
    this.toast(TOUCH[m][1]);
  }
  /** Przesuwa skalę o oktawę. */
  shift(dir: 1 | -1) {
    const v = this.state.tonal.oct + dir;
    if (v < 1 || v > 5) return;
    this.settings.set('tonal.oct', v);
  }
  /** Ile oktaw mieści ekran: mniej to szersze nuty. */
  zoom(dir: 1 | -1) {
    const v = this.state.tonal.octs + dir;
    if (v < 1 || v > 5) return;
    this.settings.set('tonal.octs', v);
  }
  /** Układanie stref wprost na polu gry. */
  zoneEdit = false;
  editZones(on: boolean) {
    const z = this.core.zones;
    if (on && !z.config.on) z.set({ on: true });
    this.zoneEdit = on;
    if (on) this.close();
    this.emit('change');
  }
  hold(on: boolean) {
    this.gestures.hold = on;
    if (!on) this.gestures.releaseHeld();
    this.settings.set('hold', on);
  }
  info(topic: Topic | HelpId) {
    this.help.open(typeof topic === 'string' ? { kind: 'entry', id: topic } : topic);
  }
  edit(path: string | null) {
    this.editing = path;
    this.emit('change');
  }
  modeName = () => MODES.find((m) => m.id === this.state.mode)?.name ?? 'własny';
  rackName = () => RACKS.find((r) => r.id === this.state.rack)?.name ?? 'własne';
  themeName = () => THEMES.find((t) => t.id === this.state.theme)?.name ?? 'własny';
  soundName = () => this.settings.title();
  setGenerator(o: Partial<Pick<AppController, 'style' | 'amount'>>) {
    Object.assign(this, o);
    this.emit('change');
  }
  power(v: Power) {
    this.settings.set('power', v);
  }
  /** Po każdej zmianie brzmienia lub obrazu: zapamiętaj poprzednie i zagraj podgląd. */
  private touched(what: string) {
    if (!/^(patch|layer|perf|fx|vis|tonal|program|bpm)/.test(what)) return;
    const fresh = what === 'program' || what.startsWith('tonal');
    if (!this.settle || fresh) this.before = this.settled;
    clearTimeout(this.settle);
    const keep = () => {
      this.settle = undefined;
      this.settled = this.settings.snapshot();
    };
    if (fresh) keep();
    else this.settle = setTimeout(keep, 1200);
    if (this.state.preview && this.open) this.hear(fresh);
  }
  /** Podgląd milczy, gdy przeszkadzałby: podczas nagrywania, odtwarzania, pętli w trakcie nagrania i gry palcem. */
  get canHear() {
    const l = this.core.looper.state;
    return (
      this.started &&
      this.studio.mode === 'idle' &&
      this.studio.player.state !== 'play' &&
      !this.core.auto.on &&
      !this.core.motion.engine.hands.some((h) => h.note) &&
      l !== 'armed' &&
      l !== 'rec' &&
      l !== 'over' &&
      l !== 'count' &&
      !this.fingers.size
    );
  }
  hear(fresh = true) {
    if (!this.canHear) return;
    this.help.stop();
    this.audition.y = clamp(1 - (1 - this.state.panel - 0.12) / 2, 0.55, 0.88);
    this.audition.play(fresh);
  }
  hearBefore() {
    const b = this.before;
    if (!b || this.studio.mode !== 'idle') return;
    this.audition.stop();
    void this.help.play({ label: 'Przed', sound: () => b, phrase: PHRASES.notes, tail: 1 });
  }
  loadSet(id: string) {
    const set = this.lib.load(id, this.state);
    if (!set) return;
    this.settings.apply(set, true, true);
    this.shelf.used('s:' + id);
  }
  saveSet(name: string) {
    const p = this.lib.save(name.trim() || 'Mój zestaw', this.settings.snapshot());
    this.state.presetId = p.id;
    this.state.dirty = false;
    this.settings.set('presetId', p.id);
    this.state.dirty = false;
    this.shelf.used('s:' + p.id);
    this.toast(p.kept ? `Zapisano „${p.name}”` : 'Pamięć jest zablokowana: zestaw zniknie po zamknięciu');
  }
  removeSet(id: string) {
    this.lib.remove(id);
    this.shelf.forget('s:' + id);
    if (this.state.presetId === id) this.settings.set('presetId', null);
    this.emit('change');
  }
  /** Lista wszystkich instrumentów. Wybór podmienia warstwę i od razu gra; bez warstwy dodaje nową. */
  pickInstrument(i: number | null) {
    const inst = i === null ? null : this.state.layers[i].inst;
    this.openMenu({
      label: i === null ? 'Nowa warstwa' : 'Instrument warstwy ' + (i + 1),
      value: inst ?? '',
      groups: allGroups(),
      onPick: (id) => {
        if (i === null) return this.settings.addLayer(id);
        this.settings.select(i);
        this.settings.setInstrument(id);
      }
    });
  }
  /** Sam instrument zamiast całego brzmienia. */
  playInst(id: string) {
    this.settings.solo(id);
    if (!id.startsWith(PREFIX)) this.shelf.used('i:' + id);
  }
  favorite(key: string) {
    this.shelf.toggle(key);
    this.emit('change');
  }
  setKind(k: AppController['kind']) {
    this.kind = k;
    this.emit('change');
  }
  /** Z biblioteki prosto do pierwszego kroku kreatora, z otwartymi samplami. */
  addSampleFlow() {
    this.step = 0;
    this.family = 'Moje';
    this.show('easy');
  }
  setSlot(i: number, slot: ModSlot | null) {
    const mx = this.state.patch.mx.map((m) => [...m] as ModSlot);
    if (slot) mx[i] = slot;
    else mx.splice(i, 1);
    this.settings.set('patch.mx', mx);
  }
  lock(id: string) {
    if (!this.locks.delete(id)) this.locks.add(id);
    this.emit('change');
  }
  /** Losuje nowe brzmienie, mierzy jego głośność i dopiero wtedy je włącza. */
  async roll() {
    if (this.rolling) return;
    this.rolling = true;
    this.emit('change');
    try {
      const next = generate(
        this.settings.snapshot(),
        {
          style: this.style,
          amount: this.amount,
          locks: new Set([...this.locks, ...(this.state.pinVis ? ['vis'] : [])]) as ReadonlySet<LockId>
        },
        this.lib,
        INSTRUMENTS
      );
      if (!this.locks.has('mix')) await autoLevel(tame(next, undefined, this.locks));
      next.presetId = null;
      this.rollName = randomName();
      this.settings.apply(next);
      this.state.dirty = true;
    } finally {
      this.rolling = false;
      this.emit('change');
    }
  }
  /** Brzmienie do podmiany na ścieżce nagrania: instrument „i:id” albo zestaw „s:id”. */
  trackSound(key: string): Instrument | null {
    const id = key.slice(2);
    if (key.startsWith('i:')) {
      const l = this.lib.layer(id);
      return { name: l.name, patch: l.patch, layers: [l] };
    }
    if (key.startsWith('s:')) {
      const set = this.lib.load(id, this.state);
      if (!set) return null;
      return {
        name: this.lib.name(id) ?? 'Zestaw',
        patch: set.layers[0]?.patch ?? BASE_PATCH,
        layers: set.layers,
        perf: set.perf,
        pal: set.vis.pal
      };
    }
    return null;
  }

  // --- granie i nagrywanie ---
  loop() {
    this.core.startAudio();
    const l = this.core.looper;
    const was = l.state;
    l.toggle();
    const tip = {
      armed: 'Zagraj: pętla zacznie się nagrywać z pierwszym dotykiem',
      count: 'Odliczam. Zacznij grać na raz',
      over: 'Dogrywasz kolejną warstwę pętli',
      play: was === 'rec' ? 'Pętla gra. Ten sam przycisk ją wyłącza' : 'Pętla gra',
      empty: 'Anulowano',
      rec: '',
      stop: 'Pętla wyłączona. Dotknij, aby włączyć'
    }[l.state];
    if (tip) this.toast(tip);
    if (l.state === 'armed' || l.state === 'count' || l.state === 'over') this.bars = false;
    if (this.full && (l.state === 'armed' || l.state === 'count')) this.close();
  }
  /** Dogranie kolejnej warstwy do pętli albo, z numerem, nagranie jej od nowa. */
  dubLoop(i?: number) {
    this.core.startAudio();
    const l = this.core.looper;
    if (!l.dub(i)) {
      if (l.full) this.toast(`Ten telefon zagra najwyżej ${l.max} warstw naraz`);
      return;
    }
    if (this.full) this.close();
    this.toast(i === undefined ? 'Dogrywasz warstwę. Zakończ przyciskiem pętli' : 'Nagrywasz tę warstwę od nowa');
  }
  loopOptions(o: Partial<LoopOptions>) {
    const l = this.core.looper;
    l.setOptions(o);
    this.storage.set('looper', l.opts);
  }
  /** Pętla jako zwykła sesja w Studio: do miksu, eksportu i późniejszego otwarcia. */
  async saveLoop(times: number) {
    const n = this.studio.list.filter((s) => s.loop).length + 1;
    const s = this.core.looper.toSession(times, 'Pętla ' + n);
    if (!s) return;
    this.view = await this.studio.add(s);
    this.show('studio');
    this.toast('Pętla jest w Studio, każda warstwa na własnej ścieżce');
  }
  openLoop(s: Session) {
    this.core.startAudio();
    this.studio.player.stop();
    if (!this.core.looper.load(s)) return;
    if (s.bpm !== this.state.bpm) this.settings.set('bpm', s.bpm);
    this.show('looper');
  }
  /** Pętla istnieje albo się nagrywa: dolny pasek pokazuje wtedy jej rząd. */
  get looping() {
    return this.core.looper.state !== 'empty';
  }
  autoplay() {
    this.core.startAudio();
    const a = this.core.auto;
    if (a.on) a.stop();
    else a.start();
    this.awake();
    this.toast(a.on ? 'Auto gra. Możesz grać razem z nim' : 'Auto wyłączone');
  }
  startRelax() {
    this.core.startAudio();
    this.loadSet(pick(['zen', 'dream', 'ocean', 'misy']));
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
    if (this.tutor === 5) this.endTutor();
    this.bars = false;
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
      this.toast('To nie jest plik sesji FLUXORA');
    }
  }

  // --- kontrolery ruchu ---
  /** Ekran nie gaśnie, gdy coś gra samo albo gdy gra się kontrolerem, czyli bez dotykania ekranu. */
  private awake() {
    const s = this.studio;
    keepAwake(
      this.started &&
        (s.mode !== 'idle' ||
          s.player.state === 'play' ||
          this.core.auto.on ||
          this.core.air.active ||
          this.core.motion.devices.linked.length > 0)
    );
  }
  /** Granie dłonią przed aparatem. Po starcie menu się chowa, żeby było widać całe pole gry. */
  async playAir(on: boolean) {
    const { air } = this.core;
    if (!on) return air.stop();
    this.core.startAudio();
    this.audition.stop();
    await air.start();
    if (air.state !== 'on') return;
    if (this.open && this.tab === 'hand') this.close();
    this.toast('Trzymaj otwartą dłoń 20–40 cm nad telefonem. Pięść wycisza');
  }
  setHand(side: SideId) {
    this.hand = side;
    this.emit('change');
  }
  /** Znany kontroler: najpierw zgody, potem połączenie. */
  connectPad(d: PadDevice) {
    this.core.startAudio();
    const m = this.core.motion.devices;
    if (d.sim) return m.connect(d);
    void m.ensure().then((ok) => (ok ? m.connect(d) : this.toast('Włącz Bluetooth i zezwól na połączenie')));
  }
  simulateMotion(on: boolean) {
    this.core.startAudio();
    this.core.motion.simulate(on);
  }
  /** Kontroler, którego ustawienia są otwarte w oknie (jego adres). */
  pad: string | null = null;
  openPad(address: string | null) {
    this.pad = address;
    this.emit('change');
  }
  findPads() {
    this.core.startAudio();
    const d = this.core.motion.devices;
    if (d.scanning) d.stopScan();
    else void d.scan();
  }
  calibrate(side: SideId) {
    this.hand = side;
    this.core.motion.engine.startCalibration(side);
    this.show('feel');
  }
  /** Przerwana kalibracja niczego nie zmienia. */
  cancelCalibration(side: SideId) {
    const d = this.core.motion.devices.bySide(side);
    const { orient } = this.core.motion.engine.hand(side);
    if (d) orient.grip = d.saved.grip ?? 0;
    this.core.motion.engine.stopCalibration(side);
  }
  centerPad(side: SideId) {
    this.core.motion.engine.center(side);
    this.toast('To jest teraz środek');
  }
  nextSound(dir: 1 | -1) {
    const ids = MASTERS.map((m) => m.id);
    const i = ids.indexOf(this.state.presetId ?? '');
    const id = ids[i < 0 ? (dir > 0 ? 0 : ids.length - 1) : (i + dir + ids.length) % ids.length];
    this.loadSet(id);
    this.toast(this.lib.name(id) ?? '');
  }
  private motionAction(a: Action, side: SideId) {
    const l = this.core.looper;
    if (a === 'record') void this.record();
    else if (a === 'loop') this.loop();
    else if (a === 'dub') {
      if (l.state === 'over') this.loop();
      else this.dubLoop();
    } else if (a === 'undo') {
      if (!l.layers.length) return;
      l.undo();
      this.toast('Cofnięto warstwę pętli');
    } else if (a === 'theme') {
      const i = THEMES.findIndex((t) => t.id === this.state.theme);
      const t = THEMES[(i + 1) % THEMES.length];
      this.settings.setTheme(t.id);
      this.toast(t.name);
    } else if (a === 'rack') {
      const i = RACKS.findIndex((r) => r.id === this.state.rack);
      const r = RACKS[(i + 1) % RACKS.length];
      this.settings.setRack(r.id);
      this.toast(r.name);
    } else if (a === 'next' || a === 'prev') this.nextSound(a === 'next' ? 1 : -1);
    else if (a === 'inst') {
      const m = this.core.motion;
      const now = m.config.hands[side].sound.slice(2) || this.state.layer.inst || '';
      const cat = INSTRUMENTS.find((x) => x.id === now)?.cat ?? 'Synth Lead';
      const same = INSTRUMENTS.filter((x) => x.cat === cat);
      const next = same[(same.findIndex((x) => x.id === now) + 1) % same.length];
      m.edit(side, { sound: 'i:' + next.id });
      this.toast(next.name);
    }
  }
  /** Zapis surowych danych czujnika: drugie dotknięcie kończy i zapisuje plik. */
  logMotion(d: PadDevice) {
    const m = this.core.motion.devices;
    if (!m.log) {
      m.startLog(d);
      return this.toast('Nagrywam dane czujnika');
    }
    const text = m.stopLog();
    if (!text) return this.toast('Nie było danych do zapisania');
    void this.export(() => ({
      filename: 'fluxora-ruch.jsonl',
      data: new Blob([text], { type: 'application/x-ndjson' })
    }));
  }
  async replayMotion(f: File) {
    try {
      this.core.startAudio();
      this.core.motion.replay(await f.text());
    } catch {
      this.toast('To nie jest zapis ruchu');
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
