import { type CSSProperties, useEffect, useState } from 'react';
import { LOCKS, type LockId, STYLES, type StyleId } from '../engine/generator.ts';
import { SCALES } from '../engine/mapping.ts';
import type { AppState, Density, ModSlot, ModSource, ModTarget, Power, QualitySetting } from '../engine/types.ts';
import { ROOTS } from '../engine/util.ts';
import type { HelpId } from '../help/content.ts';
import { type DeviceAudio, deviceAudio, host } from '../platform/native.ts';
import { useApp } from './context.ts';
import { Button, Choice, Controls, Field, Fold, Head, Info, Pick, Slider, Switch } from './controls.tsx';
import { Icon, IconButton } from './Icon.tsx';
import { SampleEditor } from './SampleEditor.tsx';
import { MODES, RACKS } from '../engine/library/index.ts';
import { ENGINE_PARAMS, FEATURES, GROUPS, isParam, MOD_SOURCES, MOD_TARGETS, PARAMS } from './params.ts';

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

export function SoundTab() {
  const { patch, layer } = useApp().state;
  return (
    <>
      <LayerPicker />
      <Head>{layer.name}</Head>
      {patch.eng === 'sample' && <SampleEditor />}
      <Controls ids={['patch.eng', ...ENGINE_PARAMS[patch.eng]]} />
      <Fold title="Obwiednia głośności" start>
        <Controls ids={GROUPS.env} />
      </Fold>
      <Fold title="Filtr">
        <Controls ids={GROUPS.filter} />
      </Fold>
      <Fold title="Korpus i dodatki">
        <Controls ids={GROUPS.body} />
      </Fold>
      <Fold title="LFO i vibrato">
        <Controls ids={GROUPS.mod} />
      </Fold>
      <Fold title="Obwiednia i macierz modulacji">
        <Controls ids={GROUPS.modEnv} />
        <Matrix />
      </Fold>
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
    <>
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
          <IconButton icon="close" label={'Usuń połączenie ' + (i + 1)} onClick={() => app.setSlot(i, null)} />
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
      <Head>Strojenie</Head>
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
      <Head>Gesty</Head>
      <Controls ids={GROUPS.gestures} />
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
        <Switch id="guides" label={FEATURES.guides} on={s.guides} onChange={(v) => app.settings.set('guides', v)} />
      </div>
    </>
  );
}

export function FxTab() {
  const app = useApp();
  return (
    <>
      <div className="grid one">
        <Field
          id="racks"
          scope="pro"
          label="Zestaw efektów"
          value={app.state.rack ?? ''}
          options={[...(app.state.rack ? [] : [['', 'Własny'] as const]), ...RACKS.map((r) => [r.id, r.name] as const)]}
          onChange={(v) => v && app.settings.setRack(v)}
        />
      </div>
      <Head>Przestrzeń</Head>
      <Controls ids={GROUPS.space} />
      <Head>Kolor</Head>
      <Controls ids={GROUPS.color} />
      <Head>Wyjście</Head>
      <Controls ids={['master']} />
    </>
  );
}

const QUALITIES: [QualitySetting, string][] = [
  ['auto', 'Auto'],
  ['low', 'Niska'],
  ['medium', 'Średnia'],
  ['high', 'Wysoka'],
  ['ultra', 'Ultra']
];
export function VisTab() {
  const app = useApp();
  const s = app.state;
  return (
    <>
      <Head>Płyn i światło</Head>
      <Controls ids={GROUPS.visual} />
      <Head>Wyświetlanie</Head>
      <div className="grid sws">
        <Field
          id="quality"
          label={FEATURES.quality}
          value={s.quality}
          options={QUALITIES}
          onChange={(q) => app.quality(q as QualitySetting)}
        />
        <Switch id="visual" label="Obraz włączony" on={s.visual} onChange={(v) => app.settings.set('visual', v)} />
      </div>
    </>
  );
}

const STYLE_LIST = Object.entries(STYLES) as [StyleId, (typeof STYLES)[StyleId]][];
export function RandomTab() {
  const app = useApp();
  const [name, setName] = useState('');
  useEffect(() => setName(app.rollName), [app.rollName]);
  const single = [...app.locks].filter(isParam);
  return (
    <>
      <div className="bar">
        <span className="now">
          <b>{app.rollName || 'Generator kombinacji'}</b>
        </span>
        <Info topic="generator" name="Generator kombinacji" />
      </div>
      <div className="items three">
        {STYLE_LIST.map(([id, st]) => (
          <div key={id} className={'it' + (id === app.style ? ' sel' : '')}>
            <button type="button" aria-pressed={id === app.style} onClick={() => app.setGenerator({ style: id })}>
              <span>
                <b>{st.name}</b>
              </span>
            </button>
            <Info topic={{ kind: 'style', name: st.name, d: st.d, u: st.u }} name={st.name} />
          </div>
        ))}
      </div>
      <div className="sl">
        <div className="hd">
          <label htmlFor="gen-amount">Intensywność</label>
          <Info topic="amount" name="Intensywność losowania" />
          <output className="val">{Math.round(app.amount * 100)}%</output>
        </div>
        <input
          type="range"
          id="gen-amount"
          min={0}
          max={100}
          value={Math.round(app.amount * 100)}
          style={{ '--v': app.amount * 100 + '%' } as CSSProperties}
          onChange={(e) => app.setGenerator({ amount: Number(e.currentTarget.value) / 100 })}
        />
      </div>
      <Button
        className={'wide hot' + (app.rolling ? ' wait' : '')}
        disabled={app.rolling}
        onClick={() => void app.roll()}
      >
        {app.rolling ? 'Losuję i mierzę głośność…' : 'Losuj'}
      </Button>
      <Head topic="locks" name="Blokady">
        Nie zmieniaj
      </Head>
      <div className="chips">
        {(Object.entries(LOCKS) as [LockId, readonly [string, string]][]).map(([id, [n]]) => (
          <button
            key={id}
            type="button"
            className={app.locks.has(id) ? 'sel' : ''}
            aria-pressed={app.locks.has(id)}
            onClick={() => app.lock(id)}
          >
            {n}
          </button>
        ))}
        {single.map((id) => (
          <button key={id} type="button" className="sel" aria-pressed onClick={() => app.lock(id)}>
            {PARAMS[id].label}
          </button>
        ))}
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          app.saveSet(name);
        }}
      >
        <input
          type="text"
          id="gen-name"
          maxLength={28}
          placeholder="Nazwa zestawu"
          aria-label="Nazwa zestawu"
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <button className="btn" type="submit">
          Zapisz zestaw
        </button>
      </form>
    </>
  );
}

export function LooperTab() {
  const app = useApp();
  const l = app.core.looper;
  return (
    <>
      <div className="grid sws">
        <Slider id="bpm" />
        <Switch id="metro" label="Metronom" on={app.state.metro} onChange={(v) => app.settings.set('metro', v)} />
      </div>
      <Head topic="looper">Looper</Head>
      <div className="row wrap">
        <Button
          className={l.state === 'rec' || l.state === 'over' || l.state === 'armed' ? 'hot' : 'on'}
          onClick={() => app.loop()}
        >
          {
            {
              empty: 'Nagraj pętlę',
              armed: 'Anuluj',
              rec: 'Zamknij pętlę',
              over: 'Zakończ warstwę',
              play: 'Wyłącz pętlę',
              stop: 'Włącz pętlę'
            }[l.state]
          }
        </Button>
        {(l.state === 'play' || l.state === 'stop') && <Button onClick={() => app.dubLoop()}>Dograj</Button>}
        {l.layers.length > 0 && <Button onClick={() => l.reset()}>Wyczyść</Button>}
      </div>
      {l.layers.map((x, i) => (
        <div className="lay" key={x.lane}>
          <span className="name">
            <b>Pętla {i + 1}</b>
            <small>gesty: {x.strokes.length}</small>
          </span>
          <Button
            className={'mini' + (x.mute ? ' on' : '')}
            pressed={x.mute}
            label={'Wycisz pętlę ' + (i + 1)}
            onClick={() => l.mute(i)}
          >
            Wycisz
          </Button>
          <IconButton icon="close" label={`Usuń pętlę ${i + 1}`} onClick={() => l.remove(i)} />
        </div>
      ))}
      <Head>Gra sama</Head>
      <Switch id="auto" label="Auto" on={app.core.auto.on} onChange={() => app.autoplay()} />
      <div className="bar">
        <Button className="grow" onClick={() => app.startRelax()}>
          Włącz tryb relaksacyjny
        </Button>
        <Info topic="relax" name="Tryb relaksacyjny" />
      </div>
    </>
  );
}

/** Funkcje z dolnego paska: tam nie ma miejsca na ⓘ, więc ich opisy są tutaj. */
const DOCK: HelpId[] = ['masters', 'looper', 'record', 'auto', 'hide', 'history', 'overdub'];
export function SetupTab() {
  const app = useApp();
  const s = app.state;
  const [info, setInfo] = useState<DeviceAudio | null>(null);
  useEffect(() => {
    void deviceAudio().then(setInfo);
  }, []);
  const set = <K extends keyof AppState>(k: K, v: AppState[K]) => app.settings.set(k, v);
  const ac = app.core.audio?.ac as AudioContext | undefined;
  const ms = ac ? Math.round((ac.baseLatency + (ac.outputLatency || 0)) * 1000) : null;
  return (
    <>
      <Button className="wide on" onClick={() => app.help.showManual(true)}>
        <Icon name="help" />
        Pomoc: instrukcja i słownik
      </Button>
      <Head topic="density" name="Wielkość kontrolek">
        Wielkość kontrolek
      </Head>
      <Choice<Density>
        value={s.density}
        options={[
          ['compact', 'Compact'],
          ['standard', 'Standard'],
          ['large', 'Large']
        ]}
        onChange={(v) => set('density', v)}
      />
      <Head>Wydajność</Head>
      <div className="grid sws">
        <Field
          id="power"
          label="Moc dźwięku"
          value={s.power}
          options={[
            ['auto', 'Auto'],
            ['eco', 'Oszczędna'],
            ['normal', 'Normalna'],
            ['max', 'Maksymalna']
          ]}
          onChange={(v) => app.power(v as Power)}
        />
        <Field
          id="latency"
          label="Opóźnienie"
          value={s.latency}
          options={[
            ['auto', 'Auto'],
            ['interactive', 'Najniższe'],
            ['balanced', 'Stabilne']
          ]}
          onChange={(v) => {
            set('latency', v as AppState['latency']);
            app.toast('Zmiana zadziała po ponownym uruchomieniu');
          }}
        />
        <Field
          id="quality"
          scope="s"
          label="Grafika"
          value={s.quality}
          options={QUALITIES}
          onChange={(q) => app.quality(q as QualitySetting)}
        />
        <Switch id="sound" label="Dźwięk włączony" on={s.sound} onChange={(v) => set('sound', v)} />
      </div>
      <Head>Przyciski i funkcje</Head>
      <div className="items">
        {DOCK.map((id) => (
          <div className="it" key={id}>
            <button type="button" onClick={() => app.info(id)}>
              <span>
                <b>{id === 'masters' ? 'Biblioteka' : FEATURES[id as keyof typeof FEATURES]}</b>
              </span>
            </button>
            <Info topic={id} name={FEATURES[id as keyof typeof FEATURES]} />
          </div>
        ))}
      </div>
      <Head>To urządzenie</Head>
      <dl className="facts">
        {ms !== null && (
          <>
            <dt>Opóźnienie wyjścia</dt>
            <dd>{ms} ms</dd>
          </>
        )}
        {ac && (
          <>
            <dt>Próbkowanie silnika</dt>
            <dd>{ac.sampleRate} Hz</dd>
          </>
        )}
        {info && (
          <>
            <dt>Wyjście i bufor</dt>
            <dd>
              {info.sampleRate} Hz, {info.framesPerBuffer} ramek
            </dd>
            <dt>Niskie opóźnienie</dt>
            <dd>{info.proAudio ? 'tak, klasa Pro' : info.lowLatency ? 'tak' : 'nie'}</dd>
            <dt>System WebView</dt>
            <dd>{info.webView}</dd>
          </>
        )}
        <dt>Grafika</dt>
        <dd>{app.visual.renderer}</dd>
        <dt>Poziom telefonu</dt>
        <dd>
          dźwięk {app.core.device.audio + 1}/4, obraz {app.core.device.visual + 1}/4
        </dd>
        <dt>Wersja</dt>
        <dd>
          FLUXORA {__APP_VERSION__}
          {host === 'claude' ? ', artefakt' : ''}, karlbyte
        </dd>
      </dl>
      <div className="bar">
        <Button className="grow" onClick={() => void app.copyReport()}>
          Skopiuj raport dla twórcy
        </Button>
        <Info topic="report" name="Raport techniczny" />
      </div>
    </>
  );
}
