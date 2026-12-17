import { type CSSProperties } from 'react';
import { SCALES } from '../engine/mapping.ts';
import { MODES, RACKS } from '../engine/library/index.ts';
import { byId, FAMILIES, isInstrument } from '../engine/library/moods.ts';
import { type MacroId, macroRaw, MACROS, type MacroSound, macroValue } from '../engine/macros.ts';
import type { ModSlot, ModSource, ModTarget, Patch } from '../engine/types.ts';
import { ROOTS } from '../engine/util.ts';
import type { HelpId } from '../help/content.ts';
import type { Topic } from '../help/system.ts';
import { useApp } from './context.ts';
import { Button, Controls, Field, Head, Info, Item, Pick, Section, Slider, Switch } from './controls.tsx';
import { Icon, IconButton } from './Icon.tsx';
import { EasyLook } from './Look.tsx';
import { CHOICES, ENGINE_PARAMS, FEATURES, GROUPS, MOD_SOURCES, MOD_TARGETS } from './params.ts';
import { SampleEditor, SampleList } from './SampleEditor.tsx';
import { SaveForm } from './Sounds.tsx';

// Moduł Kreator: najpierw prowadzenie krok po kroku, potem strony ze wszystkimi parametrami według działów.

const macroText = (id: MacroId, s: MacroSound) => {
  const v = macroRaw(id, s);
  const u = MACROS[id].unit;
  const n = (x: number) => x.toFixed(1).replace('.', ',');
  if (u === 'hz') return v < 1000 ? Math.round(v) + ' Hz' : n(v / 1000) + ' kHz';
  if (u === 'sec') return v < 1 ? Math.round(v * 1000) + ' ms' : n(v) + ' s';
  return n(v);
};
function MacroSlider({ id }: { id: MacroId }) {
  const app = useApp();
  const m = MACROS[id];
  const v = macroValue(id, app.state);
  return (
    <div className="macro">
      <div className="hd">
        <label htmlFor={id}>{m.name}</label>
        <Info topic={id} name={m.name} />
        <output className="val">{macroText(id, app.state)}</output>
      </div>
      <input
        type="range"
        id={id}
        min={0}
        max={100}
        value={Math.round(v * 100)}
        aria-valuetext={`${Math.round(v * 100)}%, od ${m.lo} do ${m.hi}`}
        style={{ '--v': v * 100 + '%' } as CSSProperties}
        onChange={(e) => app.settings.macro(id, Number(e.currentTarget.value) / 100)}
      />
      <div className="ends2">
        <small>{m.lo}</small>
        <small>{m.hi}</small>
      </div>
    </div>
  );
}

// --- krok po kroku ---
const STEPS = ['Źródło', 'Barwa', 'Efekty', 'Gra', 'Obraz', 'Zapis'];
/** Kreator: jeden rodzaj decyzji na ekranie, po kolei. Każde dotknięcie od razu gra. */
export function Wizard() {
  const app = useApp();
  const n = app.step;
  const Step = [StepBase, StepShape, StepFx, StepPlay, EasyLook, StepSave][n];
  return (
    <>
      <ol className="steps">
        {STEPS.map((name, i) => (
          <li key={name} className={i === n ? 'now' : i < n ? 'done' : ''}>
            <button type="button" aria-current={i === n ? 'step' : undefined} onClick={() => app.goStep(i)}>
              <i>{i + 1}</i>
              {name}
            </button>
          </li>
        ))}
      </ol>
      <Step />
      <Button className="wide on" onClick={() => (n < 5 ? app.goStep(n + 1) : app.close())}>
        {n < 5 ? `Dalej: ${STEPS[n + 1]}` : 'Zagraj'}
      </Button>
    </>
  );
}
interface TileProps {
  name: string;
  on: boolean;
  topic?: Topic;
  pick: () => void;
}
const Tile = ({ name, on, topic, pick }: TileProps) => (
  <div className={'it' + (on ? ' sel' : '')}>
    <button type="button" aria-pressed={on} onClick={pick}>
      <span>
        <b>{name}</b>
      </span>
    </button>
    {topic && <Info topic={topic} name={name} />}
  </div>
);
const MINE = 'Moje';
function StepBase() {
  const app = useApp();
  const now = app.state.layer;
  const own = now.patch.eng === 'sample';
  const family =
    app.family ?? (own ? MINE : FAMILIES.find((f) => f.ids.includes(now.inst ?? ''))?.name) ?? FAMILIES[0].name;
  return (
    <>
      <Head topic="wizard" name="Kreator">
        Wybierz instrument albo sampel
      </Head>
      <div className="chips line">
        {[[MINE, 'Mój sampel'], ...FAMILIES.map((f) => [f.name, f.name])].map(([k, name]) => (
          <button
            key={k}
            type="button"
            className={k === family ? 'sel' : ''}
            aria-pressed={k === family}
            onClick={() => app.setFamily(k)}
          >
            {name}
          </button>
        ))}
      </div>
      {family === MINE ? (
        <>
          <SampleList />
          <SampleEditor />
        </>
      ) : (
        <div className="items">
          {(FAMILIES.find((f) => f.name === family) ?? FAMILIES[0]).ids.map(byId).map((i) => (
            <Tile
              key={i.id}
              name={i.name}
              on={app.state.layers.length === 1 && i.id === now.inst}
              topic={{ kind: 'instrument', item: i }}
              pick={() => app.playInst(i.id)}
            />
          ))}
        </div>
      )}
      {(app.state.layers.length > 1 || !isInstrument(now.inst)) && (
        <p>Teraz gra: {app.state.layers.map((l) => l.name).join(' + ')}. Wybór instrumentu zastąpi to brzmienie.</p>
      )}
    </>
  );
}
function StepShape() {
  return (
    <>
      <Head>Filtr</Head>
      <div className="grid">
        <MacroSlider id="macro.cut" />
        <MacroSlider id="macro.res" />
      </div>
      <Head>Obwiednia</Head>
      <div className="grid">
        <MacroSlider id="macro.att" />
        <MacroSlider id="macro.rel" />
      </div>
      <Section title="Charakter" ids={['patch.drv', 'patch.vibD', 'layer.trans', 'master']} />
    </>
  );
}
/** Pierwsze dwanaście to typowe efekty. Reszta należy do gotowych zestawów. */
const EFFECTS = RACKS.slice(0, 12);
const MAIN_FX = ['fx.rev', 'fx.delay', 'fx.chorus', 'fx.drive'] as const;
function StepFx() {
  const app = useApp();
  return (
    <>
      <Head topic="racks">Efekt</Head>
      <div className="items">
        {EFFECTS.map((r) => (
          <Tile
            key={r.id}
            name={r.name}
            on={r.id === app.state.rack}
            topic={{ kind: 'rack', item: r }}
            pick={() => app.settings.setRack(r.id)}
          />
        ))}
      </div>
      <Section title="Ile efektu" ids={MAIN_FX} />
    </>
  );
}
const FEEL: [scale: string, name: string][] = [
  ['major', 'Dur'],
  ['minor', 'Moll'],
  ['majorPent', 'Pentatonika dur'],
  ['minorPent', 'Pentatonika moll'],
  ['blues', 'Bluesowa'],
  ['dorian', 'Dorycka'],
  ['lydian', 'Lidyjska'],
  ['phrygian', 'Frygijska'],
  ['hirajoshi', 'Hirajoshi'],
  ['chromatic', 'Chromatyczna']
];
function StepPlay() {
  const app = useApp();
  const s = app.state;
  return (
    <>
      <Head topic="modes">Tryb gry</Head>
      <div className="items">
        {MODES.map((m) => (
          <Tile
            key={m.id}
            name={m.name}
            on={m.id === s.mode}
            topic={{ kind: 'mode', item: m }}
            pick={() => app.settings.setMode(m.id)}
          />
        ))}
      </div>
      <Head topic="tonal.scale">Skala</Head>
      <div className="chips">
        {FEEL.map(([k, name]) => (
          <button
            key={k}
            type="button"
            className={k === s.tonal.scale ? 'sel' : ''}
            aria-pressed={k === s.tonal.scale}
            onClick={() => app.settings.set('tonal.scale', k)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="grid sws">
        <Field
          id="tonal.root"
          scope="easy"
          label="Tonacja"
          value={String(s.tonal.root)}
          options={ROOTS.map((n, i) => [String(i), n] as const)}
          onChange={(v) => app.settings.set('tonal.root', Number(v))}
        />
        <Slider id="bpm" />
      </div>
    </>
  );
}
function StepSave() {
  const app = useApp();
  const s = app.state;
  const list: [string, string][] = [
    ['Źródło', s.layers.map((l) => l.name).join(' + ')],
    ['Barwa', `cutoff ${macroText('macro.cut', s)}, release ${macroText('macro.rel', s)}`],
    ['Efekty', app.rackName()],
    ['Gra', app.modeName()],
    ['Obraz', s.pinVis ? app.themeName() : 'automatyczny']
  ];
  return (
    <>
      <Head>Twoje brzmienie</Head>
      {list.map(([k, v], i) => (
        <Item key={k} name={v} text={k} onClick={() => app.goStep(i)} />
      ))}
      <SaveForm id="wizard-name" />
      <Button className="wide" disabled={!s.dirty} onClick={() => app.settings.restore()}>
        Cofnij poprawki
      </Button>
    </>
  );
}

// --- wszystkie parametry ---
/** Wybór edytowanej warstwy, widoczny gdy jest ich więcej niż jedna. */
function LayerPicker() {
  const app = useApp();
  const { layers, sel } = app.state;
  if (layers.length < 2) return null;
  return (
    <div className="seg">
      {layers.map((l, i) => (
        <button
          key={i}
          aria-label={`Warstwa ${i + 1}: ${l.name}`}
          type="button"
          className={i === sel ? 'sel' : ''}
          aria-pressed={i === sel}
          onClick={() => app.settings.select(i)}
        >
          {i === sel ? `${i + 1}. ${l.name}` : i + 1}
        </button>
      ))}
    </div>
  );
}
export function SourceTab() {
  const app = useApp();
  const { patch, layer } = app.state;
  return (
    <>
      <LayerPicker />
      <div className="bar">
        <Head>{layer.name}</Head>
        <Button onClick={() => app.pickInstrument(app.state.sel)}>Zmień</Button>
      </div>
      {patch.eng === 'sample' && <SampleEditor />}
      <Section title="Źródło i oscylatory" topic="patch.eng" ids={['patch.eng', ...ENGINE_PARAMS[patch.eng]]} />
      <Section title="Korpus i dodatki" ids={GROUPS.body} />
      <Section title="Wyjście" ids={['layer.gain', 'layer.pan', 'layer.trans', 'master']} />
    </>
  );
}
/** Wykres ADSR: kształt widać, zanim się go usłyszy. Czas jest ściśnięty, bo ataki bywają tysiąc razy krótsze od ogonów. */
function Curve({ p }: { p: Patch }) {
  const w = (t: number) => 8 + 26 * Math.sqrt(Math.min(t, 6) / 6);
  const a = w(p.a);
  const d = a + w(p.d);
  const s = 46 - p.s * 42;
  const r = w(p.r);
  return (
    <svg className="curve" viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true">
      <path d={`M0 47L${a} 4Q${a + (d - a) * 0.3} ${s} ${d} ${s}L${100 - r} ${s}Q${100 - r * 0.7} 46 100 47z`} />
    </svg>
  );
}
export function ShapeTab() {
  const { patch } = useApp().state;
  return (
    <>
      <LayerPicker />
      <Section title="Obwiednia głośności (ADSR)" topic="patch.a" ids={GROUPS.env} before={<Curve p={patch} />} />
      <Section title="Filtr" topic="patch.cut" ids={GROUPS.filter} />
    </>
  );
}
export function ModTab() {
  return (
    <>
      <LayerPicker />
      <Section title="LFO i vibrato" ids={GROUPS.mod} />
      <Section title="Obwiednia modulacji" ids={GROUPS.modEnv} />
      <Matrix />
    </>
  );
}
function Matrix() {
  const app = useApp();
  const slots = app.state.patch.mx;
  const edit = (i: number, k: 0 | 1 | 2, v: string | number) => {
    const s = [...slots[i]] as ModSlot;
    Object.assign(s, { [k]: v });
    app.setSlot(i, s);
  };
  return (
    <section className="sec">
      <Head topic="matrix">Macierz modulacji</Head>
      {slots.map(([src, dst, amt], i) => (
        <div className="mx" key={i}>
          <Pick
            id={'mx-s' + i}
            label={`Połączenie ${i + 1}: źródło`}
            value={src}
            groups={[{ items: MOD_SOURCES }]}
            onPick={(v) => edit(i, 0, v as ModSource)}
          />
          <Pick
            id={'mx-d' + i}
            label={`Połączenie ${i + 1}: cel`}
            value={dst}
            groups={[{ items: MOD_TARGETS }]}
            onPick={(v) => edit(i, 1, v as ModTarget)}
          />
          <IconButton icon="trash" label={'Usuń połączenie ' + (i + 1)} onClick={() => app.setSlot(i, null)} />
          <input
            type="range"
            id={'mx-a' + i}
            aria-label={`Połączenie ${i + 1}: ilość`}
            min={-100}
            max={100}
            value={Math.round(amt * 100)}
            style={{ '--v': (amt + 1) * 50 + '%' } as CSSProperties}
            onChange={(e) => edit(i, 2, Number(e.currentTarget.value) / 100)}
          />
          <output>{Math.round(amt * 100)}%</output>
        </div>
      ))}
      {slots.length < 6 && (
        <Button className="wide" onClick={() => app.setSlot(slots.length, ['lfo', 'cut', 0.3])}>
          <Icon name="plus" />
          Dodaj połączenie
        </Button>
      )}
    </section>
  );
}
export function LayersTab() {
  const app = useApp();
  const s = app.state;
  const zones = Object.fromEntries(CHOICES['layer.zone'].options) as Record<string, string>;
  return (
    <>
      <Head topic="layers" name="Warstwy">
        Warstwy: {s.layers.length} z 4
      </Head>
      {s.layers.map((l, i) => (
        <Item
          key={i}
          name={`${i + 1}. ${l.name}`}
          text={zones[l.zone]}
          on={i === s.sel}
          onClick={() => app.settings.select(i)}
        >
          <button
            type="button"
            className={'tog' + (l.mute ? ' m' : '')}
            aria-pressed={l.mute}
            aria-label={'Wycisz warstwę ' + (i + 1)}
            onClick={() => app.settings.editLayer(i, { mute: !l.mute })}
          >
            M
          </button>
          <IconButton icon="swap" label={'Zmień instrument warstwy ' + (i + 1)} onClick={() => app.pickInstrument(i)} />
          <IconButton
            icon="trash"
            label={'Usuń warstwę ' + (i + 1)}
            disabled={s.layers.length < 2}
            onClick={() => app.settings.removeLayer(i)}
          />
        </Item>
      ))}
      {s.layers.length < 4 && (
        <Button className="wide" onClick={() => app.pickInstrument(null)}>
          <Icon name="plus" />
          Dodaj warstwę
        </Button>
      )}
      <Section title={`Warstwa ${s.sel + 1}: ${s.layer.name}`} ids={GROUPS.layer} />
    </>
  );
}

const plural = (n: number) => n + (n === 1 ? ' oktawa' : n < 5 ? ' oktawy' : ' oktaw');
const TUNING: [HelpId & `tonal.${string}`, readonly (readonly [string | number, string])[]][] = [
  ['tonal.root', ROOTS.map((n, i) => [i, n] as const)],
  ['tonal.scale', Object.entries(SCALES).map(([k, [n]]) => [k, n] as const)],
  ['tonal.oct', [1, 2, 3, 4, 5].map((n) => [n, String(n)] as const)],
  ['tonal.octs', [1, 2, 3, 4, 5].map((n) => [n, plural(n)] as const)]
];
export function PlayTab() {
  const app = useApp();
  const s = app.state;
  return (
    <>
      <div className="grid one">
        <Field
          id="modes"
          scope="pro"
          label="Sposób gry"
          value={s.mode}
          options={MODES.map((m) => [m.id, m.name] as const)}
          onChange={(v) => app.settings.setMode(v)}
        />
      </div>
      <Head topic="tonal.scale">Strojenie</Head>
      <div className="grid">
        {TUNING.map(([id, list]) => (
          <Field
            key={id}
            id={id}
            label={FEATURES[id]}
            value={String(app.settings.get(id))}
            options={list.map(([k, n]) => [String(k), n])}
            onChange={(v) => app.settings.set(id, list.find(([k]) => String(k) === v)![0])}
          />
        ))}
      </div>
      <Section title="Reakcja na gesty" ids={GROUPS.gestures}>
        <div className="grid sws">
          <Switch id="hold" label={FEATURES.hold} on={s.hold} onChange={(v) => app.hold(v)} />
          <Switch
            id="perf.gate"
            label={FEATURES['perf.gate']}
            on={s.perf.gate}
            onChange={(v) => app.settings.set('perf.gate', v)}
          />
          <Switch
            id="perf.strum"
            label="Uderzanie nut"
            on={s.perf.strum}
            onChange={(v) => app.settings.set('perf.strum', v)}
          />
        </div>
      </Section>
    </>
  );
}

// --- efekty ---
const RackChips = () => {
  const app = useApp();
  return (
    <div className="chips line">
      {RACKS.map((r) => (
        <button
          key={r.id}
          type="button"
          className={r.id === app.state.rack ? 'sel' : ''}
          aria-pressed={r.id === app.state.rack}
          onClick={() => app.settings.setRack(r.id)}
        >
          {r.name}
        </button>
      ))}
    </div>
  );
};
export function FxTab() {
  return (
    <>
      <Head topic="racks">Gotowe zestawy</Head>
      <RackChips />
      <Section title="Przestrzeń" ids={GROUPS.space} />
      <Section title="Kolor" ids={GROUPS.color} />
      <Section title="Wyjście" ids={['master']} />
    </>
  );
}
/** Szybkie efekty nad instrumentem: gotowy zestaw i cztery najważniejsze proporcje. */
export function QuickFx() {
  const app = useApp();
  return (
    <>
      <RackChips />
      <Controls ids={MAIN_FX} />
      <Button className="wide" onClick={() => app.show('fx', 'full')}>
        Wszystkie efekty
      </Button>
    </>
  );
}
