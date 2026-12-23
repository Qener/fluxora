import { type CSSProperties, type ReactNode, useState } from 'react';
import { INSTRUMENTS, MASTERS, MODES, RACKS, THEMES } from '../engine/library/index.ts';
import { byId, FAMILIES, FAMILY, isInstrument, MOODS, synths } from '../engine/library/moods.ts';
import { type MacroId, macroRaw, MACROS, type MacroSound, macroValue } from '../engine/macros.ts';
import type { MasterDef } from '../engine/types.ts';
import type { HelpId } from '../help/content.ts';
import type { Topic } from '../help/system.ts';
import { ROOTS } from '../engine/util.ts';
import { useApp } from './context.ts';
import { Button, Controls, Field, Head, Info, Slider, Switch } from './controls.tsx';
import { orb } from './format.ts';
import { fold } from './HelpUi.tsx';
import { Icon, type IconName, IconButton } from './Icon.tsx';
import { SampleEditor, SampleList } from './SampleEditor.tsx';

// Cztery strony menu: Brzmienia, Dopasuj, Obraz i Więcej. Tryb zaawansowany dokłada do nich zakładki ze szczegółami.

/** Z czego składa się zestaw: instrumenty i efekt. */
const recipe = (m: MasterDef) => {
  const inst = m.inst.map((x) => INSTRUMENTS.find((i) => i.id === (typeof x === 'string' ? x : x[0]))?.name);
  const rack = RACKS.find((r) => r.id === m.fx)?.name;
  const full = `${inst.join(' + ')}, ${rack}`;
  return full.length < 36 ? full : `${inst[0]} +${inst.length - 1}, ${rack}`;
};

export function EasySounds() {
  const app = useApp();
  const { lib, state: s } = app;
  const [q, setQ] = useState('');
  const [name, setName] = useState('');
  const find = fold(q.trim());
  const own = app.mood === 'own';
  const mood = MOODS.find((m) => m.id === app.mood) ?? MOODS[0];
  const hit = (x: { name: string; d: string; u: string }) => fold(x.name + x.d + x.u).includes(find);
  const sets = find ? MASTERS.filter(hit) : mood.masters.map((id) => MASTERS.find((m) => m.id === id)!);
  const set = (m: MasterDef) => (
    <div key={m.id} className={'card-row' + (m.id === s.presetId ? ' sel' : '')}>
      <button type="button" aria-pressed={m.id === s.presetId} onClick={() => app.loadSet(m.id)}>
        <i style={{ background: orb(lib.vis(m.vis).pal) }} />
        <span>
          <b>{m.name}</b>
          <small>{recipe(m)}</small>
        </span>
      </button>
      <Info topic={{ kind: 'master', item: m }} name={m.name} />
    </div>
  );
  return (
    <>
      <div className="row top">
        <input
          type="search"
          id="easy-search"
          placeholder="Szukaj…"
          aria-label="Szukaj brzmienia"
          value={q}
          onChange={(e) => setQ(e.currentTarget.value)}
        />
        <Button className={app.rolling ? 'wait' : ''} disabled={app.rolling} onClick={() => app.surprise()}>
          {app.rolling ? 'Losuję…' : 'Losuj'}
        </Button>
        <Info topic="generator" name="Losuj" />
      </div>
      {!find && (
        <div className="chips moods">
          {[...MOODS, { id: 'own', name: 'Moje' }].map((m) => (
            <button
              key={m.id}
              type="button"
              className={m.id === app.mood ? 'sel' : ''}
              aria-pressed={m.id === app.mood}
              onClick={() => app.setMood(m.id)}
            >
              {m.name}
            </button>
          ))}
        </div>
      )}
      {own && !find ? (
        <>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              app.saveSet(name || app.soundName());
              setName('');
            }}
          >
            <input
              type="text"
              id="easy-name"
              maxLength={28}
              placeholder={app.soundName()}
              aria-label="Nazwa brzmienia"
              value={name}
              onChange={(e) => setName(e.currentTarget.value)}
            />
            <Button2>Zapisz obecne</Button2>
          </form>
          {!lib.user.length && (
            <p>Tu znajdziesz swoje brzmienia. Ustaw dźwięk, jak lubisz, i zapisz go pod własną nazwą.</p>
          )}
          {lib.user.map((p) => (
            <div key={p.id} className={'card-row' + (p.id === s.presetId ? ' sel' : '')}>
              <button type="button" aria-pressed={p.id === s.presetId} onClick={() => app.loadSet(p.id)}>
                <i style={{ background: orb(p.set.vis.pal) }} />
                <span>
                  <b>{p.name}</b>
                </span>
              </button>
              <IconButton icon="close" label={'Usuń ' + p.name} onClick={() => app.removeSet(p.id)} />
            </div>
          ))}
        </>
      ) : (
        <>
          {sets.length > 0 && <Head topic="masters">Zestawy</Head>}
          {sets.map(set)}
          {!find && (
            <Button
              className="wide"
              onClick={() => {
                app.goStep(0);
                app.show('easy');
              }}
            >
              Przerób w kreatorze
            </Button>
          )}
          {(find ? Object.keys(FAMILY) : mood.cats).map((c) => {
            const list = synths(c).filter((i) => !find || hit(i));
            return list.length ? (
              <section key={c}>
                <Head>{FAMILY[c]}</Head>
                <div className="items">
                  {list.map((i) => (
                    <Tile
                      key={i.id}
                      name={i.name}
                      on={s.layers.length === 1 && !s.presetId && i.id === s.layer.inst}
                      topic={{ kind: 'instrument', item: i }}
                      pick={() => app.settings.solo(i.id)}
                    />
                  ))}
                </div>
              </section>
            ) : null;
          })}
          {find && !sets.length && !INSTRUMENTS.some((i) => !isInstrument(i.id) && hit(i)) && (
            <p>Nic nie pasuje. Spróbuj krótszego słowa.</p>
          )}
        </>
      )}
    </>
  );
}
const Button2 = ({ children }: { children: ReactNode }) => (
  <button type="submit" className="btn">
    {children}
  </button>
);

const macroText = (id: MacroId, s: MacroSound) => {
  const v = macroRaw(id, s);
  const u = MACROS[id].unit;
  return u === 'hz'
    ? v < 1000
      ? Math.round(v) + ' Hz'
      : (v / 1000).toFixed(1) + ' kHz'
    : u === 'sec'
      ? v < 1
        ? Math.round(v * 1000) + ' ms'
        : v.toFixed(1) + ' s'
      : v.toFixed(1);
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
const STEPS = ['Podstawa', 'Barwa', 'Efekty', 'Gra', 'Obraz', 'Zapis'];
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
              <small>{name}</small>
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
  dot?: string;
  pick: () => void;
}
const Tile = ({ name, on, topic, dot, pick }: TileProps) => (
  <div className={'it' + (on ? ' sel' : '')}>
    <button type="button" aria-pressed={on} onClick={pick}>
      {dot && <i style={{ background: dot }} />}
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
      <div className="chips base">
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
              pick={() => app.settings.solo(i.id)}
            />
          ))}
        </div>
      )}
      {(app.state.layers.length > 1 || !isInstrument(now.inst)) && (
        <p>
          Teraz gra: {app.state.layers.map((l) => l.name).join(' + ')} ze strony Brzmienia. Wybór instrumentu je
          zastąpi.
        </p>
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
      <Head>Charakter</Head>
      <Controls ids={['patch.drv', 'patch.vibD', 'layer.trans', 'master']} />
    </>
  );
}
/** Pierwsze dwanaście to typowe efekty. Reszta należy do gotowych zestawów. */
const EFFECTS = RACKS.slice(0, 12);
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
      <Head>Ile efektu</Head>
      <Controls ids={['fx.rev', 'fx.delay', 'fx.chorus', 'fx.drive']} />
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
  const [name, setName] = useState('');
  const list: [string, string][] = [
    ['Podstawa', s.layers.map((l) => l.name).join(' + ')],
    ['Barwa', `cutoff ${macroText('macro.cut', s)}, release ${macroText('macro.rel', s)}`],
    ['Efekty', app.rackName()],
    ['Gra', app.modeName()],
    ['Obraz', s.pinVis ? app.themeName() : 'automatyczny']
  ];
  return (
    <>
      <Head>Twoje brzmienie</Head>
      {list.map(([k, v], i) => (
        <div className="card-row" key={k}>
          <button type="button" onClick={() => app.goStep(i)}>
            <span className="pair">
              <small>{k}</small>
              <b>{v}</b>
            </span>
          </button>
        </div>
      ))}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          app.saveSet(name || app.soundName());
          setName('');
        }}
      >
        <input
          type="text"
          id="wizard-name"
          maxLength={28}
          placeholder="Nazwa"
          aria-label="Nazwa brzmienia"
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Button2>Zapisz</Button2>
      </form>
      <Button className="wide" disabled={!s.dirty} onClick={() => app.settings.restore()}>
        Cofnij poprawki
      </Button>
    </>
  );
}

export function EasyLook() {
  const app = useApp();
  const { lib, state: s } = app;
  return (
    <>
      <div className={'card-row' + (s.pinVis ? '' : ' sel')}>
        <button type="button" aria-pressed={!s.pinVis} onClick={() => app.settings.autoTheme()}>
          <i style={{ background: 'conic-gradient(#ff5a5f,#ffd84a,#3ddc84,#28c9ff,#a06bff,#ff5a5f)' }} />
          <span>
            <b>Automatyczny</b>
            <small>Zmienia się razem z zestawem</small>
          </span>
        </button>
        <Info topic="themes" name="Obraz" />
      </div>
      <div className="items">
        {THEMES.map((t) => {
          const on = s.pinVis && t.id === s.theme;
          return (
            <div key={t.id} className={'it' + (on ? ' sel' : '')}>
              <button type="button" aria-pressed={on} onClick={() => app.settings.setTheme(t.id)}>
                <i style={{ background: orb(lib.vis(t.id).pal) }} />
                <span>
                  <b>{t.name}</b>
                </span>
              </button>
              <Info topic={{ kind: 'theme', item: t }} name={t.name} />
            </div>
          );
        })}
      </div>
      <Head>Popraw wygląd</Head>
      <Controls ids={['vis.size', 'vis.life', 'vis.part', 'vis.bloom']} />
    </>
  );
}
interface LineProps {
  icon: IconName;
  id: HelpId;
  title: string;
  text: string;
  onClick: () => void;
  on?: boolean;
}
const Line = ({ icon, id, title, text, onClick, on }: LineProps) => (
  <div className={'card-row' + (on ? ' sel' : '')}>
    <button type="button" aria-pressed={on} onClick={onClick}>
      <Icon name={icon} />
      <span>
        <b>{title}</b>
        <small>{text}</small>
      </span>
    </button>
    <Info topic={id} name={title} />
  </div>
);
export function EasyMore() {
  const app = useApp();
  const s = app.state;
  const n = app.studio.list.length;
  return (
    <>
      {s.ui === 'simple' && (
        <Line
          icon="studio"
          id="record"
          title="Moje nagrania"
          text={n ? 'Zapisane: ' + n : 'Tu trafi wszystko, co nagrasz'}
          onClick={() => app.show('studio')}
        />
      )}
      <Line
        icon="motion"
        id="motion"
        title="Kontrolery ruchu"
        text={
          app.core.motion.engine.any
            ? 'Połączone. Graj, przechylając dłoń'
            : 'Graj kontrolerami TRIKI, bez dotykania ekranu'
        }
        onClick={() => app.show('motion')}
      />
      <Line
        icon="hand"
        id="hand"
        title="Graj dłonią (beta)"
        text={app.core.air.active ? 'Włączone. Dotknij, aby ustawić lub wyłączyć' : 'Aparat śledzi dłoń nad telefonem'}
        onClick={() => app.show('hand')}
      />
      <Line
        icon="auto"
        id="auto"
        title="Niech gra samo"
        text={app.core.auto.on ? 'Gra. Dotknij, aby wyłączyć' : 'Aplikacja gra, Ty możesz dogrywać'}
        on={app.core.auto.on}
        onClick={() => app.autoplay()}
      />
      <Line
        icon="loop"
        id="relax"
        title="Relaks"
        text="Wolna muzyka i krąg do oddychania"
        onClick={() => app.startRelax()}
      />
      <Line
        icon="hide"
        id="hide"
        title="Schowaj przyciski"
        text="Zostaje sam obraz i dźwięk"
        onClick={() => app.setClean(true)}
      />
      <Head>Jak to działa</Head>
      <Line
        icon="play"
        id="tutor"
        title="Samouczek"
        text="Sześć krótkich kroków na ekranie"
        onClick={() => app.startTutor()}
      />
      <div className="card-row">
        <button type="button" onClick={() => app.help.showManual(true)}>
          <Icon name="help" />
          <span>
            <b>Pomoc</b>
            <small>Instrukcja, słownik i wyszukiwarka</small>
          </span>
        </button>
      </div>
      <Head>Ustawienia</Head>
      <div className="grid one">
        <Switch id="hold" label="Nuty grają po puszczeniu palca" on={s.hold} onChange={(v) => app.hold(v)} />
        <Switch id="metro" label="Metronom" on={s.metro} onChange={(v) => app.settings.set('metro', v)} />
        <Switch id="guides" label="Linie i nazwy nut" on={s.guides} onChange={(v) => app.settings.set('guides', v)} />
        <Switch
          id="listen"
          label="Podgląd po każdej zmianie"
          on={s.preview}
          onChange={(v) => app.settings.set('preview', v)}
        />
        <Switch id="sound" label="Dźwięk włączony" on={s.sound} onChange={(v) => app.settings.set('sound', v)} />
        <Switch
          id="welcomeSound"
          label="Dźwięk powitalny"
          on={s.welcomeSound}
          onChange={(v) => app.settings.set('welcomeSound', v)}
        />
        <Switch
          id="welcomeAnim"
          label="Animacja startowa"
          on={s.welcomeAnim}
          onChange={(v) => app.settings.set('welcomeAnim', v)}
        />
        <Switch
          id="view"
          label="Tryb zaawansowany"
          on={s.ui === 'pro'}
          onChange={(v) => app.setView(v ? 'pro' : 'simple')}
        />
      </div>
    </>
  );
}
