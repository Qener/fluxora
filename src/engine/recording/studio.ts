import type { FluxoraCore } from '../core.ts';
import type {
  ExportFile,
  Fx,
  GestureEvent,
  Instrument,
  KeyValueStorage,
  MediaKind,
  Session,
  Track,
  Vis
} from '../types.ts';
import { Emitter, clone } from '../util.ts';
import { AudioRecorder } from './audio-recorder.ts';
import { VisualRecorder } from './visual-recorder.ts';
import { GestureRecorder } from './gesture-recorder.ts';
import { SessionPlayer } from './session-player.ts';
import { SessionStore } from './store.ts';
import { makeSession, uid, validate } from './model.ts';
import { validLoop } from '../looper.ts';
import { type PackedSample, SAMPLES } from '../samples.ts';
import { bufferToWav, zip } from './export.ts';
import { renderSession } from './offline-render.ts';
// Studio: koordynuje trzy niezależne rejestratory, bibliotekę sesji, odtwarzacz i eksport.
// Stany: idle -> rec | over (dogrywanie warstwy) | film (filmowanie gotowej sesji). Pauza zamraża cały silnik.

export type StudioMode = 'idle' | 'wait' | 'rec' | 'over' | 'film' | 'save';
export interface StudioEvents {
  change: void;
  progress: void;
  film: boolean;
}

export class Studio extends Emitter<StudioEvents> {
  audio = new AudioRecorder();
  visual: VisualRecorder;
  player: SessionPlayer;
  store = new SessionStore();
  mode: StudioMode = 'idle';
  paused = false;
  filming = false;
  list: Session[] = [];
  busy: { label: string; p: number } | null = null;
  ready: Promise<void>;
  private c: FluxoraCore;
  private gestures = new GestureRecorder();
  private undoStack: { s: Session; keep: Session }[] = [];
  private target!: Session;
  private t0 = 0;
  private beat0 = 0;
  private bpm0 = 0;
  private sv?: ReturnType<typeof setTimeout>;

  constructor(core: FluxoraCore, storage: KeyValueStorage) {
    super();
    this.c = core;
    this.audio = new AudioRecorder();
    this.visual = new VisualRecorder(core.visual);
    this.gestures = new GestureRecorder();
    this.player = new SessionPlayer(core);
    this.store = new SessionStore();
    this.mode = 'idle';
    this.paused = false;
    this.list = [];
    this.undoStack = [];
    this.busy = null;
    this.ready = this.store.open(storage).then((l) => {
      this.list = [...this.list, ...l];
      this.emit('change');
    });
    this.player.on('change', () => this.emit('change'));
    this.player.on('end', () => this.mode === 'film' && this.endFilm());
  }
  private get ac() {
    return this.c.audio!.ac as AudioContext;
  }
  get recording() {
    return this.mode === 'rec' || this.mode === 'over';
  }
  time() {
    return this.mode === 'rec' ? this.c.transport.clock() - this.t0 : this.player.time();
  }

  // --- nagrywanie ---
  async record() {
    if (this.mode !== 'idle' || !this.c.audio) return false;
    this.mode = 'wait';
    await this.audio.prepare(this.ac);
    this.player.stop();
    const tr = this.c.transport,
      out = this.c.audio.fx.out,
      film = this.c.settings.state.film && this.visual.supported && this.c.settings.state.visual;
    this.audio.start(out);
    this.filming = film && this.visual.start(this.ac, out);
    this.t0 = tr.clock();
    this.beat0 = tr.beatAt(this.t0);
    this.bpm0 = tr.bpm;
    this.gestures.start((t?: number) => (t || tr.clock()) - this.t0);
    this.mode = 'rec';
    this.gestures.scene(this.c.settings.snapshot());
    this.emit('change');
    return true;
  }
  overdub(s: Session) {
    // nowa warstwa na istniejącej sesji; w pętli każde okrążenie dokłada dźwięki
    if (this.mode !== 'idle' || !this.c.audio) return;
    const p = this.player;
    p.load(s);
    p.endless = !p.loop;
    p.play(p.state === 'pause' ? p.pos : 0);
    this.target = s;
    this.gestures.start((t?: number) => p.time(t), s.progs);
    this.gestures.end = p.loop ? p.len : 0;
    this.mode = 'over';
    this.emit('change');
  }
  pause() {
    if ((!this.recording && this.mode !== 'film') || this.paused) return;
    this.paused = true;
    this.c.freeze(true);
    this.audio.pause();
    this.visual.pause();
    this.emit('change');
  }
  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.c.freeze(false);
    this.audio.resume();
    this.visual.resume();
    this.emit('change');
  }
  async stop() {
    if (this.mode === 'film') return this.endFilm(true);
    if (this.mode === 'rec') {
      const g = this.gestures.stop(),
        n = this.list.length + 1,
        s = makeSession({ name: 'Sesja ' + n, bpm: this.bpm0, beat0: this.beat0, ...g, master: null });
      this.mode = 'save';
      this.list.unshift(s);
      this.emit('change');
      const [a, v] = await Promise.all([this.audio.stop(), this.filming ? this.visual.stop() : null]);
      this.unfreeze();
      s.media = {};
      const files: [MediaKind, Blob | null | undefined][] = [
        ['wav', a.wav],
        ['small', a.small],
        ['video', v]
      ];
      for (const [k, b] of files)
        if (b) {
          s.media[k] = b.type;
          await this.store.putMedia(s.id, k, b);
        }
      await this.store.put(s);
      this.mode = 'idle';
      this.emit('change');
      return s;
    }
    if (this.mode === 'over') {
      const s = this.target,
        p = this.player,
        loop = p.loop,
        g = this.gestures.stop();
      this.unfreeze();
      this.mode = 'idle';
      p.endless = false;
      p.stop();
      const au = g.automation.filter((a) => a.k === 'param' && /^(fx|vis|motion)\./.test(a.p));
      if (g.tracks.length || au.length)
        this.edit(s, () => {
          s.progs = g.progs;
          s.dur = Math.max(
            s.dur,
            loop
              ? Math.min(p.len, Math.max(0, ...g.tracks.flatMap((t) => t.clips[0].ev.map((e) => e[0]))))
              : g.tracks.length
                ? g.dur
                : 0
          );
          for (const t of g.tracks) {
            t.name = t.ctl ? t.name : 'Warstwa ' + (s.tracks.length + 1);
            t.clips[0].dur = s.dur;
            s.tracks.push(t);
          }
          s.automation = [...s.automation, ...au].sort((a, b) => a.t - b.t);
        });
      this.emit('change');
      return s;
    }
  }
  unfreeze() {
    if (this.paused) {
      this.paused = false;
      this.c.freeze(false);
    }
  }
  capture(ev: GestureEvent) {
    this.gestures.capture(ev);
  }
  /** Zmiana parametru, która nie pochodzi z ustawień: efekty z kontrolera ruchu i jego gesty. */
  mark(p: string, v: unknown) {
    if (this.recording) this.gestures.param(p, v);
  }
  change(path: string) {
    if (!this.recording || !this.gestures.on) return;
    const st = this.c.settings;
    if (path === 'program') {
      if (this.mode === 'rec') this.gestures.scene(st.snapshot());
    } else if (/^(patch|layer|perf|fx|vis|tonal)\.|^bpm$/.test(path)) {
      const [a, b] = path.split('.');
      const group = st.state[a as keyof typeof st.state];
      this.gestures.param(path, b ? (group as unknown as Record<string, unknown>)[b] : group);
    }
  }

  // --- edycja nieniszcząca ---
  edit(s: Session, f: () => void) {
    this.undoStack.push({
      s,
      keep: {
        ...s,
        tracks: s.tracks.map((t) => ({ ...t, clips: t.clips.map((c) => ({ ...c })) })),
        automation: [...s.automation],
        progs: s.progs
      }
    });
    this.undoStack = this.undoStack.slice(-30);
    f();
    s.edited = true;
    this.touch(s);
  }
  touch(s: Session) {
    if (this.player.s === s) this.player.refresh();
    clearTimeout(this.sv);
    this.sv = setTimeout(() => this.store.put(s), 300);
    this.emit('change');
  }
  canUndo(s: Session) {
    return this.undoStack.some((u) => u.s === s);
  }
  undo(s: Session) {
    let i = this.undoStack.length - 1;
    while (i >= 0 && this.undoStack[i].s !== s) i--;
    if (i < 0) return;
    const [u] = this.undoStack.splice(i, 1),
      media = s.media,
      name = s.name;
    Object.assign(s, u.keep, { media, name });
    if (this.player.s === s && this.player.state === 'play') this.player.play(this.player.time());
    this.touch(s);
  }
  instrument(s: Session, t: Track, ins: Instrument | null) {
    this.edit(s, () => {
      t.instrument = ins && clone(ins);
    });
    if (this.player.s === s) for (const [id, e] of this.player.open) if (e.lane === t.id) this.player.close(id);
  }
  /** Podmienia efekty lub obraz całej sesji. null przywraca nagrane. */
  master(s: Session, o: { fx?: { name: string; v: Fx } | null; vis?: { name: string; v: Vis } | null }) {
    this.edit(s, () => {
      const m = { ...s.master };
      if (o.fx !== undefined) Object.assign(m, { fx: o.fx?.v, fxName: o.fx?.name });
      if (o.vis !== undefined) Object.assign(m, { vis: o.vis?.v, visName: o.vis?.name });
      s.master = m.fx || m.vis ? m : null;
    });
    if (this.player.s === s && this.player.state === 'play') this.player.play(this.player.time());
  }
  rename(s: Session, n: string) {
    s.name = n.trim().slice(0, 40) || s.name;
    this.touch(s);
  }
  duplicate(s: Session) {
    const c = structuredClone(s);
    c.id = uid('s');
    c.name = s.name + ' kopia';
    c.created = Date.now();
    c.media = {};
    c.edited = true;
    this.list.unshift(c);
    this.store.put(c);
    this.emit('change');
    return c;
  }
  /** Dodaje gotową sesję, na przykład zapisaną pętlę. */
  async add(s: Session) {
    s.media = {};
    this.list.unshift(s);
    this.emit('change');
    await this.store.put(s);
    return s;
  }
  remove(s: Session) {
    if (this.mode !== 'idle') return;
    if (this.player.s === s) {
      this.player.stop();
      this.player.s = null;
    }
    clearTimeout(this.sv);
    this.list = this.list.filter((x) => x !== s);
    this.undoStack = this.undoStack.filter((u) => u.s !== s);
    this.store.remove(s.id);
    this.emit('change');
  }

  // --- film z gotowej sesji: obraz powstaje z gestów, więc nie trzeba było filmować na żywo ---
  makeFilm(s: Session) {
    if (this.mode !== 'idle' || !this.c.audio || !this.visual.supported) return false;
    const p = this.player;
    p.stop();
    p.load(s);
    p.loop = false;
    if (!this.visual.start(this.ac, this.c.audio.fx.out)) return false;
    this.target = s;
    this.mode = 'film';
    p.play(0);
    this.emit('change');
    return true;
  }
  async endFilm(abort?: boolean) {
    const s = this.target;
    if (this.mode !== 'film') return;
    this.mode = 'save';
    if (abort) this.player.stop();
    else await new Promise((r) => setTimeout(r, 2200));
    const v = await this.visual.stop();
    this.unfreeze();
    if (v && !abort) {
      (s.media ||= {}).video = v.type;
      await this.store.putMedia(s.id, 'video', v);
      await this.store.put(s);
    }
    this.mode = 'idle';
    this.emit('change');
    this.emit('film', !abort && !!v);
  }

  // --- eksport: zwraca {filename, data} ---
  private file(s: { name: string }, ext: string) {
    return (
      'fluxora-' +
      s.name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/ł/g, 'l')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') +
      ext
    );
  }
  private async work<T>(label: string, f: (progress: (p: number) => void) => Promise<T>): Promise<T> {
    this.busy = { label, p: 0 };
    this.emit('change');
    try {
      return await f((p: number) => {
        this.busy = { label, p };
        this.emit('progress');
      });
    } finally {
      this.busy = null;
      this.emit('change');
    }
  }
  async wav(s: Session): Promise<Blob> {
    const live = !s.edited && s.media?.wav && (await this.store.media(s.id, 'wav'));
    return (
      live ||
      this.work('Renderuję dźwięk', async (pr) =>
        bufferToWav(await renderSession(s, { master: this.c.settings.state.master, progress: pr }))
      )
    );
  }
  async exportWav(s: Session): Promise<ExportFile> {
    return { filename: this.file(s, '.wav'), data: await this.wav(s) };
  }
  async exportStems(s: Session): Promise<ExportFile> {
    const fs: { name: string; blob: Blob }[] = [];
    await this.work('Renderuję ścieżki', async (pr) => {
      for (let i = 0; i < s.tracks.length; i++)
        fs.push({
          name: `${i + 1}-${this.file({ name: s.tracks[i].name }, '.wav').slice(11)}`,
          blob: bufferToWav(
            await renderSession(s, {
              track: s.tracks[i],
              master: this.c.settings.state.master,
              progress: (p: number) => pr((i + p) / s.tracks.length)
            })
          )
        });
    });
    return { filename: this.file(s, '-sciezki.zip'), data: await zip(fs) };
  }
  async exportMedia(s: Session, k: MediaKind): Promise<ExportFile> {
    const b = await this.store.media(s.id, k);
    if (!b) throw Error('brak');
    return {
      filename: this.file(
        s,
        k === 'small' ? (b.type.includes('mp4') ? '.m4a' : '.webm') : b.type.includes('mp4') ? '.mp4' : '.webm'
      ),
      data: b
    };
  }
  exportSession(s: Session): ExportFile {
    const c = structuredClone(s);
    delete c.media;
    // sample użytkownika jadą w pliku, inaczej na innym urządzeniu zabrakłoby brzmienia
    const ids = new Set([...JSON.stringify(c).matchAll(/"smp":"(\w+)"/g)].map((m) => m[1]));
    const samples = Object.fromEntries([...ids].map((id) => [id, SAMPLES.pack(id)]).filter(([, p]) => p));
    if (Object.keys(samples).length) Object.assign(c, { samples });
    return { filename: this.file(s, '-sesja.json'), data: new Blob([JSON.stringify(c)], { type: 'application/json' }) };
  }
  async importSession(text: string) {
    const raw = JSON.parse(text);
    const samples = Object.entries((raw?.samples ?? {}) as Record<string, PackedSample>);
    const s = validate(raw);
    if (!validLoop(s)) delete s.loop;
    delete (s as { samples?: unknown }).samples;
    for (const [id, p] of samples) if (/^\w+$/.test(id)) await SAMPLES.unpack(id, p);
    s.id = uid('s');
    s.media = {};
    s.edited = true;
    s.created = Date.now();
    this.list.unshift(s);
    await this.store.put(s);
    this.emit('change');
    return s;
  }
  tick() {
    this.player.tick();
  }
}
