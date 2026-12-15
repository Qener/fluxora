import { PHRASES, type PhraseNote, type PreviewSound, renderPhrase } from '../engine/preview.ts';
import { type MacroId, MACROS, setMacro } from '../engine/macros.ts';
import type { SettingsManager } from '../engine/settings.ts';
import type { InstrumentDef, MasterDef, Patch, PerfDef, RackDef, ThemeDef } from '../engine/types.ts';
import { clone, Emitter } from '../engine/util.ts';
import { CHOICES, FEATURES, isParam, PARAMS, type ParamSpec } from '../ui/params.ts';
import { ENGINES, HELP, type HelpEntry, type HelpId } from './content.ts';

// Help System: niezależny moduł. Dostarcza treść okna pomocy i odsłuch A/B.
// Odsłuch ma własny kontekst audio, więc nie zna loopera, nagrywania ani pauzy głównego silnika.

export type Topic =
  | { kind: 'entry'; id: HelpId }
  | { kind: 'instrument'; item: InstrumentDef }
  | { kind: 'mode'; item: PerfDef }
  | { kind: 'rack'; item: RackDef }
  | { kind: 'theme'; item: ThemeDef }
  | { kind: 'master'; item: MasterDef }
  | { kind: 'engine'; id: string }
  | { kind: 'style'; name: string; d: string; u: string };

export interface HelpView {
  title: string;
  tag?: string;
  entry: HelpEntry;
  /** Warianty odsłuchu. Pusta lista = brak odsłuchu (np. dla parametrów obrazu). */
  /** Odsłuch włącza to, od czego parametr zależy (np. FM przy proporcji FM). */
  note?: string;
  samples: { label: string; sound: () => PreviewSound; phrase: PhraseNote[]; tail: number }[];
}

export function titleOf(id: HelpId): string {
  if (isParam(id)) return PARAMS[id].label;
  if (id in CHOICES) return CHOICES[id as keyof typeof CHOICES].label;
  return FEATURES[id as keyof typeof FEATURES];
}
/** Parametr zależny od innego, wyłączonego teraz parametru: odsłuch musi go włączyć, inaczej oba warianty brzmią tak samo. */
function wake(id: string, p: Patch): boolean {
  const k = id.slice(6);
  const before = JSON.stringify(p);
  const min = (key: keyof Patch, v: number) => {
    if ((p[key] as number) < v) Object.assign(p, { [key]: v });
  };
  if (['o2', 's2', 'd2'].includes(k)) min('l2', 0.5);
  if (['o3', 's3', 'd3'].includes(k)) min('l3', 0.5);
  if (k === 'spr' || k === 'wid') min('uni', p.eng === 'grain' ? 1 : 5);
  if (['fmR', 'fmE', 'ma', 'md', 'ms'].includes(k) && p.eng === 'fm') min('fmI', 1);
  if (k === 'fmR' && p.eng !== 'fm') min('fmI', 0.8);
  if (['fm2R', 'alg', 'c2R'].includes(k)) min('fm2I', 0.8);
  if (k === 'c2R') p.alg = 2;
  if (['md', 'ms'].includes(k) && p.eng === 'fm') min('fmE', 0.8);
  if (['fa', 'fd', 'fs'].includes(k)) min('fenv', 2.5);
  if (['res', 'track', 'lfoF', 'fenv', 'fa', 'fd', 'fs'].includes(k) && p.ft === 'lowpass')
    p.cut = Math.min(p.cut, 1600);
  if (k === 'd') p.s = Math.min(p.s, 0.2);
  if (k === 's') Object.assign(p, { a: Math.min(p.a, 0.1), d: Math.min(p.d, 0.5) });
  if (k === 'vow') Object.assign(p, { body: 'vowel', bm: 1 });
  if (k === 'bm' && p.body === 'none') p.body = 'violin';
  if (k === 'body') min('bm', 0.8);
  if (k === 'vibR') min('vibD', 25);
  if ((k === 'lfoR' || k === 'lfoT') && !p.lfoF && !p.lfoA && !p.lfoP) p.lfoF = 1.2;
  if ((k === 'l2R' || k === 'l2T') && !p.mx.some((m) => m[0] === 'lfo2')) p.mx = [...p.mx, ['lfo2', 'cut', 0.5]];
  if (['ma', 'md', 'ms'].includes(k) && p.eng !== 'fm' && !p.mx.some((m) => m[0] === 'env'))
    p.mx = [...p.mx, ['env', 'cut', 0.6]];
  if (k === 'pT') min('pD', 2);
  if (k === 'pC') min('pN', 0.8);
  if (k === 'rmR' || k === 'rmM') min('rmD', 0.9);
  return JSON.stringify(p) !== before;
}
const ALWAYS_SLIDE = ['perf.snap', 'perf.dyn', 'perf.glide', 'perf.y', 'perf.strum', 'patch.track'];
const NOTES = [
  'patch.r',
  'perf.rel',
  'layer.rel',
  'fx.rev',
  'fx.revT',
  'fx.delay',
  'fx.delFb',
  'fx.delDiv',
  'fx.echo',
  'fx.echoT',
  'fx.echoFb'
];

export class HelpSystem extends Emitter<{ change: void }> {
  topic: Topic | null = null;
  manual = false;
  /** Etykieta granego wariantu i stan przygotowania. */
  playing = '';
  loading = '';
  private ac: AudioContext | null = null;
  private src: AudioBufferSourceNode | null = null;
  private run = 0;
  private settings: SettingsManager;

  constructor(settings: SettingsManager) {
    super();
    this.settings = settings;
  }
  open(topic: Topic) {
    this.stop();
    this.topic = topic;
    this.emit('change');
  }
  close() {
    this.stop();
    this.topic = null;
    this.emit('change');
  }
  showManual(on: boolean) {
    this.manual = on;
    if (!on) this.close();
    this.emit('change');
  }
  private now(): PreviewSound {
    const { layers, perf, fx, tonal, bpm } = this.settings.state;
    return clone({ layers, perf, fx, tonal, bpm });
  }
  view(t: Topic): HelpView {
    const lib = this.settings.lib;
    const dry = () => ({ ...this.now(), fx: lib.fx('room') });
    switch (t.kind) {
      case 'entry':
        return { title: titleOf(t.id), entry: HELP[t.id], samples: this.samples(t.id), note: this.note(t.id) };
      case 'instrument': {
        const patch = lib.patch(t.item.id);
        const e = ENGINES[patch.eng];
        const low = patch.shift <= -2 || t.item.cat === 'Percussion';
        return {
          title: t.item.name,
          tag: t.item.cat,
          entry: {
            d: t.item.d,
            fx: e.d + (patch.eng === 'sub' && patch.fmI > 0.1 ? ' Tutaj fale są dodatkowo modulowane FM.' : ''),
            ex: t.item.u,
            with: e.with
          },
          samples: [
            {
              label: 'Odsłuch',
              sound: () => ({
                ...dry(),
                layers: [lib.layer(t.item.id)],
                perf: lib.perf('harmonic'),
                tonal: { root: 0, scale: 'minor', oct: 3, octs: 2 }
              }),
              phrase: patch.a > 0.25 ? PHRASES.chord : PHRASES.notes,
              tail: low ? 1 : 1.6
            }
          ]
        };
      }
      case 'mode':
        return {
          title: t.item.name,
          tag: 'Tryb gry',
          entry: {
            d: t.item.d,
            fx: 'Zmienia reakcję na gesty. Instrument, efekty i obraz zostają.',
            ex: t.item.u,
            with: HELP.modes.with
          },
          samples: [
            {
              label: 'Odsłuch na Twoim brzmieniu',
              sound: () => ({ ...this.now(), perf: lib.perf(t.item.id) }),
              phrase: PHRASES.slide,
              tail: 1.2
            }
          ]
        };
      case 'rack':
        return {
          title: t.item.name,
          tag: 'Efekty',
          entry: {
            d: t.item.d,
            fx: 'Zmienia przestrzeń i kolor. Instrument, tryb gry i obraz zostają.',
            ex: t.item.u,
            with: HELP.racks.with
          },
          samples: [
            {
              label: 'Bez efektów',
              sound: () => ({ ...this.now(), fx: lib.fx('dry') }),
              phrase: PHRASES.notes,
              tail: 2
            },
            {
              label: 'Z efektami',
              sound: () => ({ ...this.now(), fx: lib.fx(t.item.id) }),
              phrase: PHRASES.notes,
              tail: 2
            }
          ]
        };
      case 'theme':
        return {
          title: t.item.name,
          tag: 'Motyw obrazu',
          entry: { d: t.item.d, fx: 'Zmienia tylko wygląd. Dźwięk zostaje.', ex: t.item.u, with: HELP.themes.with },
          samples: []
        };
      case 'master':
        return {
          title: t.item.name,
          tag: 'Zestaw',
          entry: {
            d: t.item.d,
            fx: 'Zmienia instrumenty, tryb gry, efekty i obraz naraz.',
            ex: t.item.u,
            with: `Instrumenty: ${t.item.inst.map((x) => lib.instrument(typeof x === 'string' ? x : x[0])?.name).join(', ')}.`
          },
          samples: [
            { label: 'Odsłuch', sound: () => lib.load(t.item.id, this.settings.state)!, phrase: PHRASES.chord, tail: 2 }
          ]
        };
      case 'engine':
        return {
          title: CHOICES['patch.eng'].options.find(([k]) => k === t.id)![1],
          tag: 'Technika syntezy',
          entry: ENGINES[t.id],
          samples: []
        };
      case 'style':
        return {
          title: t.name,
          tag: 'Styl generatora',
          entry: {
            d: t.d,
            fx: 'Wyznacza kategorie instrumentów, tryby, efekty, skale i tempo, z których losuje generator.',
            ex: t.u,
            with: HELP.generator.with
          },
          samples: []
        };
    }
  }
  private note(id: HelpId): string | undefined {
    if (id.startsWith('patch.') && wake(id, this.now().layers[this.settings.state.sel].patch))
      return 'Na czas odsłuchu zmieniam też parametr, od którego ten zależy. Twoje ustawienia zostają.';
  }
  /** Porównanie: to samo brzmienie z jedną zmienioną wartością. */
  private samples(id: HelpId): HelpView['samples'] {
    const [group] = id.split('.');
    if (id.startsWith('macro.')) {
      const m = id as MacroId;
      const to = (v: number) => () => {
        const s = this.now();
        setMacro(m, s, v);
        return s;
      };
      const phrase = PHRASES.notes;
      return [
        { label: MACROS[m].lo, sound: to(0.05), phrase, tail: 2 },
        { label: 'teraz', sound: () => this.now(), phrase, tail: 2 },
        { label: MACROS[m].hi, sound: to(0.95), phrase, tail: 2 }
      ];
    }
    if (!['patch', 'layer', 'perf', 'fx'].includes(group) || id === 'layer.zone') return [];
    const change = (v: unknown) => () => {
      const s = this.now();
      const [g, k] = id.split('.');
      const sel = this.settings.state.sel;
      const target = g === 'patch' ? s.layers[sel].patch : g === 'layer' ? s.layers[sel] : g === 'perf' ? s.perf : s.fx;
      Object.assign(target, { [k]: v });
      if (g === 'patch' || g === 'layer') {
        if (g === 'patch') wake(id, s.layers[sel].patch);
        Object.assign(target, { [k]: v });
        // słychać samą edytowaną warstwę na całym ekranie
        s.layers = [{ ...s.layers[sel], zone: 'all', mute: false }];
      }
      if (id === 'fx.revT') s.fx.rev = Math.max(s.fx.rev, 0.45);
      if (id === 'fx.delFb' || id === 'fx.delDiv') s.fx.delay = Math.max(s.fx.delay, 0.5);
      if (id === 'fx.echoT' || id === 'fx.echoFb') s.fx.echo = Math.max(s.fx.echo, 0.5);
      if (id === 'perf.beat') s.perf.gate = true;
      return s;
    };
    const tail = /rev|del|echo|\.r$|rel/i.test(id) ? 2.6 : 1;
    const phrase =
      id === 'perf.swirl'
        ? PHRASES.swirl
        : ALWAYS_SLIDE.includes(id)
          ? PHRASES.slide
          : NOTES.includes(id)
            ? PHRASES.notes
            : PHRASES.hold;
    const mk = (label: string, v: unknown) => ({ label, sound: change(v), phrase, tail });
    if (isParam(id)) {
      const p: ParamSpec = PARAMS[id];
      const at = (u: number) => (p.exp ? p.min * (p.max / p.min) ** u : p.min + u * (p.max - p.min));
      const off = group === 'fx' && p.min === 0 && id !== 'fx.delFb' && id !== 'fx.echoFb';
      const cur = this.settings.get(id) as number;
      const safe = p.unit === 'int' || p.unit === 'st' ? Math.round : (v: number) => v;
      return [
        mk(off ? 'Bez' : 'Nisko', off ? 0 : safe(at(0.08))),
        mk('Teraz', cur),
        mk(off ? 'Dużo' : 'Wysoko', safe(at(off ? 0.8 : 0.9)))
      ];
    }
    if (id in CHOICES)
      return CHOICES[id as keyof typeof CHOICES].options.slice(0, 12).map(([v, n]) => mk(String(n), v));
    if (id === 'perf.gate' || id === 'perf.strum') return [mk('Wyłączone', false), mk('Włączone', true)];
    return [];
  }
  async play(s: HelpView['samples'][number]) {
    if (this.playing === s.label) return this.stop();
    this.stop();
    const run = ++this.run;
    this.loading = s.label;
    this.emit('change');
    try {
      this.ac ??= new AudioContext({ latencyHint: 'playback' });
      void this.ac.resume();
      const b = await renderPhrase(s.sound(), s.phrase, s.tail);
      if (run !== this.run) return;
      const src = this.ac.createBufferSource();
      src.buffer = b;
      src.connect(this.ac.destination);
      src.onended = () => {
        if (this.src === src) this.stop();
      };
      src.start();
      this.src = src;
      this.playing = s.label;
    } finally {
      if (run === this.run) this.loading = '';
      this.emit('change');
    }
  }
  stop() {
    this.run++;
    const s = this.src;
    this.src = null;
    this.playing = this.loading = '';
    try {
      s?.stop();
    } catch {}
    this.emit('change');
  }
}
