import type { GestureEvent, Mapped, Program, Scene, KeyValueStorage } from './types.ts';
import type { SettingsManager } from './settings.ts';
import type { VisualEngine } from './visual.ts';
import { AudioEngine } from './audio.ts';
import { MappingEngine } from './mapping.ts';
import { Transport } from './transport.ts';
import { Looper } from './looper.ts';
import { Studio } from './recording/studio.ts';
import { AutoPlayer } from './auto.ts';
// FluxoraCore: jedna szyna gestów. Palec, looper, sesja i tryb Auto wołają to samo input(),
// a każdy gest trafia równocześnie do dźwięku i obrazu.

export class FluxoraCore {
  settings: SettingsManager;
  visual: VisualEngine;
  mapping = new MappingEngine();
  audio: AudioEngine | null = null;
  transport: Transport;
  looper: Looper;
  studio: Studio;
  auto: AutoPlayer;
  frozen = false;
  scene: Scene | null = null;
  onLive?: (ev: GestureEvent, m: Mapped) => void;
  onFreeze?: () => void;
  private meta = new Map<string, Program>();

  constructor(settings: SettingsManager, visual: VisualEngine, storage: KeyValueStorage) {
    this.settings = settings;
    this.visual = visual;
    this.mapping = new MappingEngine();
    this.audio = null;
    this.meta = new Map();
    this.transport = new Transport(
      () => (this.audio ? this.audio.ac.currentTime : performance.now() / 1000),
      settings.state.bpm
    );
    this.looper = new Looper(this);
    this.studio = new Studio(this, storage);
    this.auto = new AutoPlayer(this);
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
    const ac = new AudioContext({ latencyHint: this.settings.state.latency });
    const was = this.auto.on;
    this.auto.stop();
    this.audio = new AudioEngine(ac);
    this.setPower();
    ac.resume();
    this.transport.origin = ac.currentTime;
    this.transport.resync();
    this.audio.apply(this.settings.state);
    this.studio.audio.prepare(ac);
    if (was) this.auto.start(this.auto.relax);
  }
  /** Budżet głosów: „Auto” wybiera oszczędniejszy na telefonach z małą liczbą rdzeni. */
  setPower() {
    const p = this.settings.state.power;
    this.audio?.power(p === 'auto' ? ((navigator.hardwareConcurrency || 4) >= 8 ? 'normal' : 'eco') : p);
  }
  resume() {
    const a = this.audio?.ac as AudioContext | undefined;
    if (a && a.state !== 'running' && !document.hidden && !this.frozen) a.resume();
  }
  freeze(f: boolean) {
    // pauza nagrania: staje zegar audio, obraz, looper i pogłos, więc wznowienie jest bez szwu
    this.frozen = f;
    this.visual.frozen = f;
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
    this.visual.setVis(v.vis, v.fx);
    this.visual.on = s.visual;
    this.audio?.apply({ ...s, fx: v.fx, bpm: this.transport.bpm });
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
  input(ev: GestureEvent) {
    if (ev.type !== 'down' && !this.meta.has(ev.id)) return; // gest rozpoczęty podczas pauzy
    ev.prog ||= this.meta.get(ev.id) || this.settings.prog;
    const pr = ev.prog,
      m = this.mapping.map(ev, pr),
      a = this.audio;
    if (ev.type === 'down') {
      this.meta.set(ev.id, pr);
      a?.on(ev.id, pr, m, ev.t, ev.lane, ev.finger);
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
    if (s.metro && i % 4 === 0) a.click(t, i % 16 === 0);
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
    if (this.frozen) return;
    this.studio.tick();
    this.transport.tick();
    this.looper.tick();
    this.auto.tick();
    this.audio?.tick();
  }
}
