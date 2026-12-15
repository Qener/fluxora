import { useEffect, useState } from 'react';
import { SCALES } from '../engine/mapping.ts';
import { MODES, PRESETS } from '../engine/presets.ts';
import type { Preset, QualitySetting } from '../engine/types.ts';
import { ROOTS } from '../engine/util.ts';
import { type DeviceAudio, deviceAudio } from '../platform/native.ts';
import { useApp } from './context.ts';
import { Button, Choice, Group, Select, Slider, Sliders, Switch } from './controls.tsx';
import { orb } from './format.ts';
import { IconButton } from './Icon.tsx';
import * as P from './params.ts';

export function PresetsTab() {
  const app = useApp();
  const [name, setName] = useState('');
  const tile = (p: Preset) => (
    <button
      key={p.id}
      type="button"
      className={'pre' + (p.id === app.state.presetId ? ' sel' : '')}
      onClick={() => app.settings.apply(app.presets.load(p.id)!)}
    >
      <i className="orb" style={{ background: orb((p.full?.vis ?? p.vis)!.pal!) }} />
      <b>{p.name}</b>
      <small>{MODES[p.mode]?.name}</small>
    </button>
  );
  return (
    <>
      <div className="pres">{PRESETS.map(tile)}</div>
      {app.presets.user.length > 0 && (
        <>
          <h2>Twoje</h2>
          <div className="pres">
            {app.presets.user.map((p) => (
              <div className="own" key={p.id}>
                {tile(p)}
                <IconButton icon="close" label={'Usuń ' + p.name} onClick={() => app.removePreset(p.id)} />
              </div>
            ))}
          </div>
        </>
      )}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          app.savePreset(name);
          setName('');
        }}
      >
        <input
          type="text"
          id="preset-name"
          maxLength={24}
          placeholder="Nazwa brzmienia"
          aria-label="Nazwa brzmienia"
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <button className="btn" type="submit">
          Zapisz
        </button>
      </form>
      <Button className="wide" onClick={() => app.mutate()}>
        Wylosuj nowe brzmienie
      </Button>
    </>
  );
}

const MODE_LIST = Object.entries(MODES).map(([k, m]) => [k, m.name] as const);
const SCALE_LIST = Object.entries(SCALES).map(([k, [n]]) => [k, n] as const);
const plural = (n: number) => n + (n === 1 ? ' oktawa' : n < 5 ? ' oktawy' : ' oktaw');

export function ModeTab() {
  const app = useApp();
  const s = app.state;
  return (
    <>
      <Choice value={s.mode} options={MODE_LIST} onChange={(m) => app.settings.apply(app.presets.fromMode(m))} />
      <p>{MODES[s.mode].desc}</p>
      <Group title="Strojenie">
        <Select path="tonal.root" label="Tonacja" options={ROOTS.map((n, i) => [i, n] as const)} />
        <Select path="tonal.scale" label="Skala" options={SCALE_LIST} />
        <Select
          path="tonal.oct"
          label="Najniższa oktawa"
          options={[1, 2, 3, 4, 5].map((n) => [n, String(n)] as const)}
        />
        <Select path="tonal.octs" label="Zakres" options={[1, 2, 3, 4, 5].map((n) => [n, plural(n)] as const)} />
      </Group>
      <Group title="Gesty">
        <Select
          path="patch.y"
          label="Oś Y steruje"
          options={[
            ['volume', 'Głośnością'],
            ['filter', 'Filtrem'],
            ['timbre', 'Barwą (FM)'],
            ['vibrato', 'Vibratem']
          ]}
        />
        <Sliders specs={P.GESTURES} />
      </Group>
      <Switch
        label="Podtrzymaj nuty"
        hint="Nuta gra po oderwaniu palca. Dotknij jej ponownie, aby zgasła"
        on={s.hold}
        onChange={(v) => app.hold(v)}
      />
      <Switch
        label="Pulsy w tempie"
        hint="Przytrzymanie gra rytm zamiast ciągłego tonu"
        on={s.patch.gate}
        onChange={(v) => app.settings.set('patch.gate', v)}
      />
      <Switch label="Linie nut" on={s.guides} onChange={(v) => app.settings.set('guides', v)} />
    </>
  );
}

export function SoundTab() {
  return (
    <>
      <Group title="Oscylatory">
        <Select path="patch.o1" label="Fala 1" options={P.WAVES} />
        <Select path="patch.o2" label="Fala 2" options={P.WAVES} />
        <Select path="patch.o3" label="Fala 3" options={P.WAVES} />
        <Sliders specs={P.OSCILLATORS} />
      </Group>
      <Group title="Obwiednia ADSR">
        <Sliders specs={P.ENVELOPE} />
      </Group>
      <Group title="Filtr głosu">
        <Sliders specs={P.FILTER} />
      </Group>
      <Group title="Modulacja">
        <Select path="patch.lfoT" label="Kształt LFO" options={P.WAVES} />
        <Sliders specs={P.MODULATION} />
      </Group>
    </>
  );
}

export function FxTab() {
  return (
    <>
      <Group title="Przestrzeń">
        <Sliders specs={P.REVERB} />
        <Sliders specs={P.DELAY} />
        <Select path="fx.delDiv" label="Rytm delaya" options={P.DELAY_RHYTHM} />
        <Sliders specs={P.ECHO} />
      </Group>
      <Group title="Kolor">
        <Sliders specs={P.COLOR} />
      </Group>
      <Group title="Wyjście">
        <Slider {...P.VOLUME[0]} />
      </Group>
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
      <h2>Jakość grafiki</h2>
      <Choice value={s.quality} options={QUALITIES} onChange={(q) => app.quality(q)} />
      <Switch
        label="Obraz"
        hint="Wyłącz, aby grać samym dźwiękiem i oszczędzać baterię"
        on={s.visual}
        onChange={(v) => app.settings.set('visual', v)}
      />
      <Switch
        label="Dźwięk"
        hint="Wyłącz, aby zostawić samą wizualizację"
        on={s.sound}
        onChange={(v) => app.settings.set('sound', v)}
      />
      <Group title="Płyn i światło">
        <Select
          path="vis.sym"
          label="Symetria"
          options={[
            [1, 'Brak'],
            [2, '2 osie'],
            [3, '3 osie'],
            [4, '4 osie'],
            [6, '6 osi']
          ]}
        />
        <Sliders specs={P.VISUALS} />
      </Group>
    </>
  );
}

export function LooperTab() {
  const app = useApp();
  const l = app.core.looper;
  return (
    <>
      <Group title="Tempo">
        <Slider {...P.TEMPO[0]} />
      </Group>
      <Switch
        label="Metronom"
        hint="Nie trafia do nagrań"
        on={app.state.metro}
        onChange={(v) => app.settings.set('metro', v)}
      />
      <h2>Looper na żywo</h2>
      {!l.layers.length && (
        <p>
          Naciśnij przycisk pętli na dole i zagraj. Drugie naciśnięcie zamyka pętlę do pełnych taktów, kolejne dodają
          warstwy. W nagraniu każda warstwa staje się osobną ścieżką.
        </p>
      )}
      {l.layers.map((x, i) => (
        <div className="item" key={x.lane}>
          <b>Warstwa {i + 1}</b>
          <small>gesty: {x.strokes.length}</small>
          <Button onClick={() => l.mute(i)}>{x.mute ? 'Włącz' : 'Wycisz'}</Button>
          <IconButton icon="close" label={`Usuń warstwę ${i + 1}`} onClick={() => l.remove(i)} />
        </div>
      ))}
      {l.layers.length > 0 && (
        <div className="row">
          <Button onClick={() => (l.state === 'stop' ? l.play() : l.stop())}>
            {l.state === 'stop' ? 'Odtwórz pętlę' : 'Zatrzymaj pętlę'}
          </Button>
          <Button onClick={() => l.reset()}>Wyczyść</Button>
        </div>
      )}
      <h2>Relaks</h2>
      <p>Wolna, samogrająca muzyka z kręgiem prowadzącym oddech. Interfejs znika, możesz dogrywać.</p>
      <Button className="wide" onClick={() => app.startRelax()}>
        Włącz tryb relaksacyjny
      </Button>
    </>
  );
}

export function DeviceTab() {
  const app = useApp();
  const [info, setInfo] = useState<DeviceAudio | null>(null);
  useEffect(() => {
    void deviceAudio().then(setInfo);
  }, []);
  const ac = app.core.audio?.ac as AudioContext | undefined;
  const ms = ac ? Math.round((ac.baseLatency + (ac.outputLatency || 0)) * 1000) : null;
  return (
    <>
      <h2>Opóźnienie dźwięku</h2>
      <Choice
        value={app.state.latency}
        options={[
          ['interactive', 'Najniższe'],
          ['balanced', 'Stabilne']
        ]}
        onChange={(v) => {
          app.settings.set('latency', v);
          app.toast('Zmiana zadziała po ponownym uruchomieniu aplikacji');
        }}
      />
      <p>Wybierz „Stabilne”, jeśli dźwięk przerywa. Słuchawki Bluetooth zawsze dodają własne opóźnienie.</p>
      <h2>Ten telefon</h2>
      <dl>
        {ms !== null && (
          <>
            <dt>Opóźnienie wyjścia zgłaszane przez system</dt>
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
            <dt>Próbkowanie wyjścia i bufor sprzętowy</dt>
            <dd>
              {info.sampleRate} Hz, {info.framesPerBuffer} ramek
            </dd>
            <dt>Ścieżka audio o niskim opóźnieniu</dt>
            <dd>{info.proAudio ? 'tak, klasa Pro' : info.lowLatency ? 'tak' : 'nie'}</dd>
            <dt>Android System WebView</dt>
            <dd>{info.webView}</dd>
          </>
        )}
        <dt>Grafika</dt>
        <dd>{app.visual.renderer}</dd>
      </dl>
      <p>Sonic Flow {__APP_VERSION__}. karlbyte</p>
    </>
  );
}
