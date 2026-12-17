import type { FluxoraCore } from '../engine/core.ts';
import { BASE_PATCH, perfOf } from '../engine/sound.ts';
import type { GestureEvent, KeyValueStorage, Program } from '../engine/types.ts';
import { clone, Emitter } from '../engine/util.ts';
import type { Ble } from './ble.ts';
import {
  type Action,
  baseHand,
  bend,
  complete,
  type FxMod,
  type HandConfig,
  type ModeId,
  modeOf,
  type MotionConfig,
  paletteOf,
  type Profile,
  type SideId,
  SIDES,
  withMode
} from './config.ts';
import { chordOf } from '../engine/chords.ts';
import { SCALES } from '../engine/mapping.ts';
import { DeviceManager } from './devices.ts';
import { GestureLab } from './lab.ts';
import { MotionEngine, type MotionHost } from './engine.ts';
import { Simulator } from './simulator.ts';

// Łącznik: spina urządzenia, silnik ruchu i FLUXORĘ oraz pamięta ustawienia i profile.

/** Radio na czas, gdy platforma nie ma Bluetooth (podgląd w przeglądarce). */
const NO_BLE: Ble = {
  listen() {},
  status: async () => ({ supported: false, on: false, granted: false }),
  prepare: async () => ({ supported: false, on: false, granted: false }),
  scan: async () => {},
  connect: async () => {
    throw Error('Brak Bluetooth');
  },
  disconnect: async () => {},
  write: async () => {},
  rssi: async () => {}
};

export class MotionLink extends Emitter<{
  change: void;
  action: { action: Action; side: SideId };
  lost: string;
  always: { side: SideId; on: boolean };
  custom: string;
}> {
  readonly lab: GestureLab;
  readonly engine: MotionEngine;
  readonly sim = new Simulator();
  devices: DeviceManager;
  profiles: Profile[];
  profile = '';
  private core: FluxoraCore;
  private store: KeyValueStorage;
  private progs = new Map<string, { base: Program; perf: unknown; color: string; prog: Program }>();
  private prog: Program;
  private loop = '';

  constructor(core: FluxoraCore, store: KeyValueStorage) {
    super();
    this.core = core;
    this.store = store;
    this.prog = core.settings.prog;
    this.lab = new GestureLab(store);
    this.lab.on('change', () => this.emit('change'));
    this.lab.on('match', ({ g, side }) => {
      this.engine.run(side, g.action, g.name);
      this.emit('custom', g.name);
    });
    this.profiles = store
      .get<Profile[]>('motion.profiles', [])
      .map((p) => ({ ...complete(p), id: p.id, name: p.name }));
    this.engine = new MotionEngine(this.host(), complete(store.get('motion.config', null)));
    this.engine.setConfig(this.engine.config);
    this.engine.on('change', () => this.emit('change'));
    this.engine.on('always', (e) => {
      this.emit('always', e);
      // dioda pokazuje stan na samym kontrolerze, bo grając nie patrzy się na telefon
      const d = this.devices.bySide(e.side);
      if (d?.status === 'live' && d.driver.led && !d.sim) void this.devices.setLed(d, e.on).catch(() => {});
    });
    this.devices = this.wire(NO_BLE);
    core.settings.on('change', (k) => this.sound(k));
    core.looper.on('change', () => {
      const s = core.looper.state;
      // trzymana nuta zaczyna się od nowa, żeby trafiła do pętli od jej początku
      if (s !== this.loop && (s === 'armed' || s === 'over')) this.engine.renote();
      this.loop = s;
    });
    setInterval(() => this.devices.tick(), 250);
  }
  /** Podłącza radio telefonu. Wołane raz, zanim cokolwiek się połączy. */
  use(ble: Ble) {
    this.devices = this.wire(ble);
  }
  private wire(ble: Ble) {
    const d = new DeviceManager(ble, this.sim, this.store);
    d.on('change', () => this.emit('change'));
    d.on('lost', (x) => this.emit('lost', x.name));
    d.on('samples', ({ side, samples }) => this.engine.feed(side, samples));
    d.on('stream', ({ device, side, on }) => {
      if (on) this.engine.attach(side, device.saved.bias, device.saved.grip);
      else {
        const o = this.engine.hand(side).orient;
        if (o.measured) device.saved.bias = [...o.bias];
        this.engine.detach(side);
        d.save();
      }
    });
    return d;
  }
  private host(): MotionHost {
    const c = this.core;
    return {
      now: () => performance.now() / 1000,
      input: (ev: GestureEvent) => {
        if (!c.frozen || ev.type === 'up') c.play(ev);
      },
      program: (h, sound) => this.program(h, sound),
      interval: (p, x, n) => {
        const m = c.mapping;
        const d = Math.round(((x - 0.05) / 0.9) * m.degrees(p));
        return m.semis(d + n, p) - m.semis(d, p);
      },
      chord: (p, id) => chordOf(id, (SCALES[p.tonal.scale] ?? SCALES.major)[1].length),
      trace: (x, side, playing, button) => this.lab.take(x, side, performance.now() / 1000, playing, button),
      fx: (mods: readonly FxMod[], burst: number) => {
        const b = c.base;
        const o = mods.length || burst ? bend(b.fx, b.vis, mods, burst) : { fx: {}, vis: {} };
        const look = this.engine.any ? modeOf(this.engine.config.mode).vis : undefined;
        c.overlay('motion', o.fx, { ...look, ...o.vis });
      },
      action: (action, side) => this.emit('action', { action, side }),
      mark: (name, v) => c.studio.mark(name, v)
    };
  }
  /** Brzmienie ręki. Ten sam obiekt, dopóki nic się nie zmieni: nagranie i pętla rozpoznają go po tożsamości. */
  private program(h: HandConfig, sound: string): { prog: Program; follow: boolean } {
    const base = this.core.settings.prog;
    const key = [sound, h.color, JSON.stringify(h.perf), h.quant, h.root, h.scale, h.oct, h.octs, h.glide].join('|');
    const old = this.progs.get(key);
    if (old?.base === base) return { prog: old.prog, follow: !sound };
    const lib = this.core.settings.lib;
    const id = sound.slice(2);
    const part: Partial<Program> = {};
    if (sound.startsWith('i:')) {
      const l = lib.layer(id);
      Object.assign(part, { name: l.name, patch: l.patch, layers: [l] });
      // perkusja i krótkie dźwięki nie znoszą powolnego narastania z bieżącego trybu gry
      const f = perfOf(base);
      part.perf = { ...f, att: l.patch.s < 0.2 ? 0 : f.att };
    } else if (sound.startsWith('s:')) {
      const set = lib.load(id, this.core.settings.state);
      if (set) {
        const l = clone(set.layers);
        Object.assign(part, { name: lib.name(id) ?? 'Zestaw', patch: l[0]?.patch ?? BASE_PATCH, layers: l });
        part.perf = set.perf;
      }
    }
    const prog: Program = { ...base, ...part, pal: paletteOf(h.color) };
    prog.perf = { ...(prog.perf ?? perfOf(base)), ...h.perf };
    if (h.quant !== 'sound') prog.perf.snap = h.quant === 'free' ? 0 : 1;
    if (h.glide !== null) prog.perf.glide = h.glide;
    prog.tonal = {
      root: h.root ?? base.tonal.root,
      scale: h.quant === 'chromatic' ? 'chromatic' : (h.scale ?? base.tonal.scale),
      oct: h.oct ?? base.tonal.oct,
      octs: h.octs ?? base.tonal.octs
    };
    if (this.progs.size > 24) this.progs.delete(this.progs.keys().next().value!);
    this.progs.set(key, { base, perf: h.perf, color: h.color, prog });
    return { prog, follow: !sound };
  }
  private sound(k: string) {
    if (k === 'program' && this.prog !== this.core.settings.prog) this.engine.renote();
    this.prog = this.core.settings.prog;
  }

  // --- ustawienia ---
  get config() {
    return this.engine.config;
  }
  private put(c: MotionConfig) {
    this.engine.setConfig(c);
    this.store.set('motion.config', c);
    this.emit('change');
  }
  setMode(mode: ModeId) {
    this.profile = '';
    this.put(withMode(this.config, mode));
  }
  edit(side: SideId, o: Partial<HandConfig>) {
    this.put({ ...this.config, hands: { ...this.config.hands, [side]: { ...this.config.hands[side], ...o } } });
  }
  /** Przywraca ustawienia fabryczne bieżącego trybu. */
  reset() {
    const { mode } = this.config;
    this.profile = '';
    this.put({
      mode,
      hands: Object.fromEntries(SIDES.map((s) => [s.id, baseHand(s.id, mode)])) as MotionConfig['hands']
    });
  }
  /** Ustawienia fabryczne jednego kontrolera razem z kierunkiem „w prawo”. Zwraca funkcję, która to cofa. */
  resetHand(side: SideId): () => void {
    const before = this.config.hands[side];
    const { orient } = this.engine.hand(side);
    const d = this.devices.bySide(side);
    const was = d?.saved.grip ?? orient.grip;
    const grip = (v: number) => {
      orient.grip = v;
      if (d) d.saved.grip = v;
      this.devices.save();
    };
    this.profile = '';
    grip(0);
    orient.center();
    this.edit(side, baseHand(side, this.config.mode));
    return () => {
      grip(was);
      this.edit(side, before);
    };
  }
  saveProfile(name: string) {
    const p: Profile = { ...clone(this.config), id: 'm' + Date.now().toString(36), name: name.trim().slice(0, 28) };
    this.profiles = [p, ...this.profiles];
    this.profile = p.id;
    this.store.set('motion.profiles', this.profiles);
    this.emit('change');
  }
  loadProfile(id: string) {
    const p = this.profiles.find((x) => x.id === id);
    if (!p) return;
    this.profile = id;
    this.put(complete(clone(p)));
  }
  removeProfile(id: string) {
    this.profiles = this.profiles.filter((p) => p.id !== id);
    if (this.profile === id) this.profile = '';
    this.store.set('motion.profiles', this.profiles);
    this.emit('change');
  }
  /** Zapamiętuje, gdzie jest „w prawo”, na podstawie bieżącego przechylenia. */
  learnRight(side: SideId): boolean {
    const o = this.engine.hand(side).orient;
    if (!o.learnRight()) return false;
    const d = this.devices.bySide(side);
    if (d) d.saved.grip = o.grip;
    this.devices.save();
    return true;
  }
  /** Przenosi wynik kalibracji do ustawień i pamięci kontrolera. */
  applyCalibration(side: SideId) {
    const h = this.engine.hand(side);
    const r = h.cal?.result;
    const d = this.devices.bySide(side);
    if (r) {
      if (d) {
        if (r.right) d.saved.grip = h.orient.grip;
        if (r.bias) d.saved.bias = [...h.orient.bias];
        this.devices.save();
      }
      if (r.range || r.dead)
        this.edit(side, {
          ...(r.range ? { range: r.range } : {}),
          ...(r.dead ? { dead: r.dead } : {}),
          feel: 'custom'
        });
    }
    this.engine.stopCalibration(side);
  }
  /** Dwa kontrolery na niby: do wypróbowania trybów bez sprzętu. */
  simulate(on: boolean) {
    const d = this.devices;
    if (!on) {
      for (const x of d.list.filter((y) => y.sim)) d.forget(x);
      return;
    }
    d.add({ address: 'sim:1', name: 'Symulator 1' });
    d.add({ address: 'sim:2', name: 'Symulator 2' });
  }
  replay(text: string) {
    this.devices.add({ address: this.sim.load(text), name: 'Zapis ruchu' });
  }
  get simulated() {
    return this.devices.list.some((d) => d.sim);
  }
}
