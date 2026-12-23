import type { Fx, GestureEvent, Mapped, Program, Scene, KeyValueStorage, Vis } from './types.ts';
import type { SettingsManager } from './settings.ts';
import type { VisualEngine } from './visual.ts';
import { AudioEngine, type PowerLevel } from './audio.ts';
import { guess, measure } from './bench.ts';
import { Device, GlitchWatch } from './device.ts';
import { MappingEngine } from './mapping.ts';
import { Transport } from './transport.ts';
import { Looper } from './looper.ts';
import { Studio } from './recording/studio.ts';
import { AutoPlayer } from './auto.ts';
import { HandLink } from '../hand/link.ts';
import { MotionLink } from '../motion/link.ts';
import { ZoneRouter } from './zones.ts';
import { perfOf } from './sound.ts';
import { Strum } from './strum.ts';
// FluxoraCore: jedna szyna gestów. Palec, looper, sesja i tryb Auto wołają to samo input(),
// a każdy gest trafia równocześnie do dźwięku i obrazu.

interface Over {
  fx: Partial<Fx>;
  vis: Partial<Vis>;
}
const NOTHING: Over = { fx: {}, vis: {} };

export class FluxoraCore {
  settings: SettingsManager;
  visual: VisualEngine;
  mapping = new MappingEngine();
  audio: AudioEngine | null = null;
  transport: Transport;
  looper: Looper;
  studio: Studio;
  auto: AutoPlayer;
  /** Kontrolery ruchu. */
  readonly motion: MotionLink;
  /** Granie dłonią przed aparatem. */
  readonly air: HandLink;
  /** Podział pola gry na strefy. */
  readonly zones: ZoneRouter;
  /** Efekty i obraz zmienione ruchem lub strefą: nakładki na ustawienia, które znikają razem z gestem. */
  private overs = { motion: NOTHING, zones: NOTHING };
  private over = NOTHING;
  readonly device: Device;
  readonly watch = new GlitchWatch();
  /** Dźwięk czeka na chwilę ciszy, żeby wystartować z większym buforem. */
  private rebuild = false;
  frozen = false;
  scene: Scene | null = null;
  onLive?: (ev: GestureEvent, m: Mapped) => void;
  onFreeze?: () => void;
  private meta = new Map<string, Program>();

  constructor(settings: SettingsManager, visual: VisualEngine, storage: KeyValueStorage) {
    this.settings = settings;
    this.device = new Device(storage);
    if (!this.device.measured) this.device.guess(guess());
    this.visual = visual;
    this.mapping = new MappingEngine();
    this.audio = null;
    this.meta = new Map();
    this.transport = new Transport(
      () => (this.audio ? this.audio.ac.currentTime : performance.now() / 1000),
      settings.state.bpm
    );
    this.looper = new Looper(this, storage.get('looper', {}));
    this.studio = new Studio(this, storage);
    this.auto = new AutoPlayer(this);
    this.zones = new ZoneRouter(this, storage);
    this.motion = new MotionLink(this, storage);
    this.air = new HandLink(this, storage);
    this.transport.onStep((i, t) => this.step(i, t));
    settings.on('change', (k: string) => this.sync(k));
    this.sync('program');
    setInterval(() => this.tick(), 25);
  }
  startAudio() {
    // musi być wywołane w trakcie gestu użytkownika
    if (this.audio) {
      this.resume();
      return;
    }
    const was = this.auto.on;
    this.auto.stop();
    this.open();
    if (was) this.auto.start(this.auto.relax);
  }
  /** Bufor dźwięku: im słabszy telefon, tym większy zapas przed zacięciem. */
  get latency(): AudioContextLatencyCategory | number {
    const l = this.settings.state.latency;
    return l === 'auto' ? ([0.12, 0.07, 0.035, 'interactive'] as const)[this.device.audio] : l;
  }
  private open() {
    // na najsłabszym sprzęcie 32 kHz: o jedną trzecią mniej liczenia, a pasmo nadal sięga 16 kHz
    const ac = new AudioContext({
      latencyHint: this.latency,
      ...(this.device.audio === 0 ? { sampleRate: 32000 } : {})
    });
    this.audio = new AudioEngine(ac);
    this.setPower();
    ac.resume();
    this.transport.origin = ac.currentTime;
    this.transport.resync();
    this.audio.apply(this.settings.state);
    this.studio.audio.prepare(ac);
    this.looper.mix();
    this.watch.reset();
  }
  /** Moc dźwięku: „Auto” bierze poziom zmierzony na tym telefonie. */
  setPower() {
    const p = this.settings.state.power;
    this.audio?.power(p === 'auto' ? (['mini', 'eco', 'mid', 'normal'] as PowerLevel[])[this.device.audio] : p);
  }
  /** Pełny pomiar telefonu: raz na uruchomienie, gdy nic nie gra i nikt nie dotyka ekranu. */
  private still = 0;
  private tested = false;
  busy: () => boolean = () => false;
  private probe() {
    if (this.tested || document.hidden) return;
    if (this.busy() || (this.audio && !this.quiet) || this.auto.on || this.looper.state === 'play') {
      this.still = 0;
      return;
    }
    if (++this.still < 100) return;
    this.tested = true;
    void measure(this.settings.lib)
      .then((x) => {
        this.device.bench(x);
        this.setPower();
      })
      .catch(() => {});
  }
  /** Telefon nie nadąża: lżejszy dźwięk od zaraz, a większy bufor przy najbliższej ciszy. */
  private guard() {
    const ac = this.audio?.ac as (AudioContext & { playbackStats?: { underrunEvents?: number } }) | undefined;
    if (!ac || ac.state !== 'running' || document.hidden) return this.watch.reset();
    const u = ac.playbackStats?.underrunEvents;
    if (this.watch.check(ac.currentTime, performance.now() / 1000, typeof u === 'number' ? u : undefined)) {
      this.device.slowAudio();
      this.setPower();
      this.rebuild = this.settings.state.latency === 'auto';
    }
    if (this.rebuild && this.quiet) {
      this.rebuild = false;
      const beat = this.transport.beat;
      this.open();
      // pętla i metronom idą dalej od tego samego miejsca
      this.transport.origin = this.transport.clock() - (beat * 60) / this.transport.bpm;
      this.transport.resync();
      this.render();
      void ac.close().catch(() => {});
    }
  }
  private get quiet() {
    const a = this.audio!;
    return (
      !a.voices.size &&
      this.studio.mode === 'idle' &&
      this.studio.player.state !== 'play' &&
      this.looper.state !== 'rec' &&
      this.looper.state !== 'count'
    );
  }
  resume() {
    const a = this.audio?.ac as AudioContext | undefined;
    if (a && a.state !== 'running' && !document.hidden && !this.frozen) a.resume();
  }
  freeze(f: boolean) {
    // pauza nagrania: staje zegar audio, obraz, looper i pogłos, więc wznowienie jest bez szwu
    this.frozen = f;
    this.visual.frozen = f;
    this.motion.engine.pause(f);
    if (f) this.air.engine.release();
    if (f) {
      this.onFreeze?.();
      (this.audio?.ac as AudioContext | undefined)?.suspend();
    } else this.resume();
  }
  setScene(v: Scene | null) {
    // efekty i obraz odtwarzanej sesji, bez nadpisywania ustawień użytkownika
    this.scene = v;
    if (v && v.bpm !== this.transport.bpm) this.transport.setBpm(v.bpm);
    if (!v) this.transport.setBpm(this.settings.state.bpm);
    this.render();
  }
  render() {
    const s = this.settings.state,
      v = this.scene || s;
    this.visual.setVis({ ...v.vis, ...this.over.vis }, { ...v.fx, ...this.over.fx });
    this.visual.on = s.visual;
    this.audio?.apply({ ...s, fx: { ...v.fx, ...this.over.fx }, bpm: this.transport.bpm });
  }
  /** Efekty bez udziału ruchu: ustawienia użytkownika albo odtwarzana sesja. */
  get base() {
    return this.scene || this.settings.state;
  }
  /** Nakłada efekty z kontrolera. Omija ustawienia, więc nie zmienia brzmienia użytkownika ani nie odświeża menu. */
  overlay(src: 'motion' | 'zones', ownFx: Partial<Fx>, ownVis: Partial<Vis>) {
    const was = this.over;
    this.overs[src] = { fx: ownFx, vis: ownVis };
    const { motion, zones } = this.overs;
    const { fx, vis } = (this.over = { fx: { ...motion.fx, ...zones.fx }, vis: { ...motion.vis, ...zones.vis } });
    const b = this.base;
    this.visual.setVis({ ...b.vis, ...vis }, { ...b.fx, ...fx });
    this.audio?.fx.apply({ ...b.fx, ...fx }, this.transport.bpm);
    for (const [g, now, old] of [
      ['fx', fx, was.fx],
      ['vis', vis, was.vis]
    ] as const)
      for (const k of new Set([...Object.keys(now), ...Object.keys(old)])) {
        const v = (now as Record<string, number>)[k] ?? (b[g] as unknown as Record<string, number>)[k];
        if (v !== (old as Record<string, number>)[k]) this.studio.mark(`${g}.${k}`, Math.round(v * 1e3) / 1e3);
      }
  }
  sync(k: string) {
    const s = this.settings.state,
      v = this.scene,
      [a, b] = k.split('.');
    if (k === 'bpm' && !v) this.transport.setBpm(s.bpm);
    if (v && b && (a === 'fx' || a === 'vis'))
      Object.assign(v, { [a]: { ...v[a], [b]: (s[a] as unknown as Record<string, unknown>)[b] } });
    if (k === 'power') this.setPower();
    this.render();
    this.studio?.change(k);
  }
  /** Gest na żywo, z palca albo kontrolera: najpierw strefy, potem wspólna szyna. */
  play(ev: GestureEvent) {
    this.zones.input(ev);
  }
  /** Palec gra każdą nutę osobno, nawet gdy brzmienie tego nie ustawia. */
  fingerNotes = false;
  private strum = new Strum();
  /**
   * Uderzanie nut działa przed looperem i nagraniem, więc zapisują już osobne nuty. Dlatego dzielone są
   * tylko gesty na żywo: odtworzenie nagrania nie dzieli ich drugi raz.
   */
  /** Brzmienie gestu z chwili dotknięcia: nuty z podziału grają tym samym. */
  private progs = new Map<string, Program>();
  input(ev: GestureEvent) {
    if (ev.type === 'down') this.progs.set(ev.id, ev.prog || this.settings.prog);
    const pr = this.progs.get(ev.id) || ev.prog || this.settings.prog;
    if (ev.type === 'up') this.progs.delete(ev.id);
    const on = ev.src === 'live' && (perfOf(pr).strum || (this.fingerNotes && !ev.ctl));
    for (const e of this.strum.feed(ev, on, () => this.mapping.guides(pr).map((g) => g.x)))
      this.pass(e === ev || e.type !== 'down' ? e : { ...e, prog: pr });
  }
  private pass(ev: GestureEvent) {
    if (ev.type !== 'down' && !this.meta.has(ev.id)) return; // gest rozpoczęty podczas pauzy
    ev.prog ||= this.meta.get(ev.id) || this.settings.prog;
    const pr = ev.prog,
      m = this.mapping.map(ev, pr),
      a = this.audio;
    if (ev.type === 'down') {
      this.meta.set(ev.id, pr);
      a?.on(ev.id, pr, m, ev.t, ev.lane, ev.finger, ev.follow);
      this.visual.down(ev.id, ev, m, pr);
    } else if (ev.type === 'move') {
      a?.move(ev.id, m, ev.t);
      this.visual.move(ev.id, ev, m);
    } else {
      this.meta.delete(ev.id);
      a?.off(ev.id, ev.t);
      this.visual.up(ev.id);
    }
    if (ev.src === 'live') {
      this.looper.capture(ev);
      this.onLive?.(ev, m);
    }
    this.studio.capture(ev);
  }
  step(i: number, t: number) {
    const a = this.audio,
      s = this.settings.state;
    if (!a) return;
    if (i % 4 === 0 && (s.metro || this.looper.counting(i / 4))) a.click(t, i % 16 === 0);
    const hit = new Set(a.step(i, t));
    if (!hit.size) return;
    setTimeout(
      () => {
        for (const [id, vs] of a.byId) if (vs.some((v) => hit.has(v))) this.visual.pulse(id, i % 8 === 0 ? 1.1 : 0.85);
      },
      Math.max(0, (t - a.ac.currentTime) * 1000)
    );
  }
  tick() {
    if (this.frozen) return this.watch.reset();
    this.guard();
    this.probe();
    this.studio.tick();
    this.transport.tick();
    this.looper.tick();
    this.auto.tick();
    this.motion.engine.tick();
    this.air.tick();
    this.audio?.tick(this.device.audio > 1 ? 0.1 : 0.2);
  }
}
