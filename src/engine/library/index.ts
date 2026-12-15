import { PREFIX, sampleGain, SAMPLES } from '../samples.ts';
import { BASE_FX, BASE_VIS, makeLayer, pickPerf } from '../sound.ts';
import type {
  Fx,
  InstrumentDef,
  KeyValueStorage,
  Layer,
  LegacyPreset,
  MasterDef,
  Patch,
  Perf,
  SoundSet,
  UserPreset,
  Vis
} from '../types.ts';
import { clone } from '../util.ts';
import { INSTRUMENTS } from './instruments.ts';
import { LEVELS } from './levels.ts';
import { MASTERS } from './masters.ts';
import { MODES } from './modes.ts';
import { RACKS } from './racks.ts';
import { THEMES } from './themes.ts';

// Biblioteka: instrument, tryb gry, efekty i obraz to cztery niezależne wybory. Zestaw łączy je w całość.

const by = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));
const instruments = by(INSTRUMENTS);
const modes = by(MODES);
const racks = by(RACKS);
const themes = by(THEMES);

export class Library {
  private storage: KeyValueStorage;
  user: UserPreset[];

  constructor(storage: KeyValueStorage) {
    this.storage = storage;
    this.user = storage.get<UserPreset[]>('library', []).filter((p) => p?.set?.layers?.length);
    const old = storage.get<LegacyPreset[]>('presets', []).filter((p) => p?.full);
    for (const p of old) if (!this.user.some((u) => u.id === p.id)) this.user.push(this.fromLegacy(p));
    if (old.length && storage.set('library', this.user)) storage.set('presets', []);
  }
  /** Preset z wersji do 0.3: sposób gry był wtedy częścią brzmienia. */
  fromLegacy(p: LegacyPreset): UserPreset {
    const layer = makeLayer(p.full.patch, { name: p.name });
    return {
      id: p.id,
      name: p.name,
      set: {
        layers: [layer],
        perf: pickPerf(p.full.patch),
        fx: { ...BASE_FX, ...p.full.fx },
        vis: { ...BASE_VIS, ...p.full.vis },
        mode: modes.has(p.mode) ? p.mode : 'harmonic',
        rack: null,
        theme: null,
        presetId: p.id,
        tonal: { root: 9, scale: p.scale || 'minor', oct: 3, octs: 2 },
        bpm: 104
      }
    };
  }
  get rackIds() {
    return RACKS.map((r) => r.id);
  }
  get themeIds() {
    return THEMES.map((t) => t.id);
  }
  instrument(id: string | null): InstrumentDef | undefined {
    if (id?.startsWith(PREFIX)) return this.fromSample(id.slice(PREFIX.length));
    return id ? instruments.get(id) : undefined;
  }
  patch(id: string): Patch {
    const d = this.instrument(id) ?? INSTRUMENTS[0];
    return { ...makeLayer(d.p).patch, gain: (d.p.gain ?? 1) * (LEVELS[d.id] ?? 1) };
  }
  layer(id: string, o: Partial<Layer> = {}): Layer {
    return clone({ ...makeLayer({}, o), inst: id, name: this.instrument(id)?.name ?? 'Sampel', patch: this.patch(id) });
  }
  /** Sampel użytkownika jako zwykły instrument: działa w warstwach, zestawach i nagraniach. */
  private fromSample(id: string): InstrumentDef | undefined {
    const s = SAMPLES.map.get(id);
    if (!s) return undefined;
    return {
      id: PREFIX + id,
      name: s.name,
      cat: 'Moje',
      d: 'Twój plik dźwiękowy grany palcem.',
      u: 'Wszystko, co wczytasz.',
      p: {
        eng: 'sample',
        smp: id,
        smR: s.root ?? 60,
        smK: s.root !== null,
        gD: 22,
        gS: 0.11,
        gJ: 0.03,
        wid: 0.3,
        a: 0.004,
        d: 0.3,
        s: 1,
        r: 0.2,
        cut: 12000,
        track: 0,
        gain: sampleGain(s)
      }
    } as InstrumentDef;
  }
  perf(id: string): Perf {
    return pickPerf(modes.get(id)?.perf ?? {});
  }
  fx(id: string): Fx {
    return { ...BASE_FX, ...racks.get(id)?.fx };
  }
  vis(id: string): Vis {
    return clone({ ...BASE_VIS, ...themes.get(id)?.vis });
  }
  master(id: string | null): MasterDef | undefined {
    return MASTERS.find((m) => m.id === id);
  }
  /** Kompletny zestaw. Skala i tempo, których zestaw nie określa, zostają bez zmian. */
  load(id: string, now: Pick<SoundSet, 'tonal' | 'bpm'>): SoundSet | null {
    const u = this.user.find((p) => p.id === id);
    if (u) return { ...clone(u.set), presetId: id };
    const m = this.master(id);
    if (!m) return null;
    return {
      layers: m.inst.map((x) => (typeof x === 'string' ? this.layer(x) : this.layer(x[0], x[1]))),
      perf: { ...this.perf(m.mode), ...m.perf },
      fx: this.fx(m.fx),
      vis: this.vis(m.vis),
      mode: m.mode,
      rack: m.fx,
      theme: m.vis,
      presetId: id,
      tonal: { ...now.tonal, scale: m.scale ?? now.tonal.scale },
      bpm: m.bpm ?? now.bpm
    };
  }
  name(id: string | null) {
    return this.user.find((p) => p.id === id)?.name ?? this.master(id)?.name;
  }
  save(name: string, set: SoundSet): UserPreset {
    const id = 'u' + Date.now().toString(36);
    const p: UserPreset = { id, name, set: { ...clone(set), presetId: id } };
    this.user.push(p);
    p.kept = this.storage.set('library', this.user);
    return p;
  }
  remove(id: string) {
    this.user = this.user.filter((p) => p.id !== id);
    this.storage.set('library', this.user);
  }
}
export { INSTRUMENTS, MASTERS, MODES, RACKS, THEMES };
export { CATEGORIES } from './instruments.ts';
