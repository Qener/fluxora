import { useEffect, useState } from 'react';
import type { AppState, Density, Power, QualitySetting } from '../engine/types.ts';
import { type DeviceAudio, deviceAudio, host } from '../platform/native.ts';
import { useApp } from './context.ts';
import { Button, Choice, Field, Head, Info, Item, Switch } from './controls.tsx';
import { QUALITIES } from './Look.tsx';

// Moduł Ustawienia: jedna strona podzielona na działy.

const size = (n: number) =>
  (n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(n / 1e6)) + ' MB').replace('.', ',');
export function SettingsTab() {
  const app = useApp();
  const s = app.state;
  const [info, setInfo] = useState<DeviceAudio | null>(null);
  const [used, setUsed] = useState<number | null>(null);
  useEffect(() => {
    void deviceAudio().then(setInfo);
    void navigator.storage
      ?.estimate?.()
      .then((e) => setUsed(e.usage ?? null))
      .catch(() => {});
  }, []);
  const set = <K extends keyof AppState>(k: K, v: AppState[K]) => app.settings.set(k, v);
  const ac = app.core.audio?.ac as AudioContext | undefined;
  const ms = ac ? Math.round((ac.baseLatency + (ac.outputLatency || 0)) * 1000) : null;
  return (
    <>
      <Item
        name="Pomoc"
        text="Instrukcja, słownik i wyszukiwarka"
        icon="help"
        onClick={() => app.help.showManual(true)}
      />
      <Item name="Samouczek" text="Sześć krótkich kroków na ekranie" icon="play" onClick={() => app.startTutor()}>
        <Info topic="tutor" name="Samouczek" />
      </Item>

      <Head>Dźwięk</Head>
      <Switch id="sound" label="Dźwięk włączony" on={s.sound} onChange={(v) => set('sound', v)} />
      <Switch id="listen" label="Podgląd po każdej zmianie" on={s.preview} onChange={(v) => set('preview', v)} />
      <Switch id="metro" label="Metronom" on={s.metro} onChange={(v) => set('metro', v)} />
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
      </div>

      <Head>Obraz</Head>
      <div className="grid one">
        <Field
          id="quality"
          scope="s"
          label="Jakość grafiki"
          value={s.quality}
          options={QUALITIES}
          onChange={(q) => app.quality(q as QualitySetting)}
        />
      </div>
      <Switch id="visual" label="Obraz włączony" on={s.visual} onChange={(v) => set('visual', v)} />

      <Head topic="density">Wielkość przycisków i tekstu</Head>
      <Choice<Density>
        value={s.density}
        options={[
          ['compact', 'Mniejsze'],
          ['standard', 'Zwykłe'],
          ['large', 'Duże']
        ]}
        onChange={(v) => set('density', v)}
      />
      <Switch id="guides" label="Linie i nazwy nut" on={s.guides} onChange={(v) => set('guides', v)} />
      <Switch id="hold" label="Nuty grają po puszczeniu palca" on={s.hold} onChange={(v) => app.hold(v)} />

      <Head>Uruchamianie</Head>
      <Switch id="welcomeSound" label="Dźwięk powitalny" on={s.welcomeSound} onChange={(v) => set('welcomeSound', v)} />
      <Switch id="welcomeAnim" label="Animacja startowa" on={s.welcomeAnim} onChange={(v) => set('welcomeAnim', v)} />

      <Head>Pamięć i to urządzenie</Head>
      <dl className="facts">
        <dt>Nagrania</dt>
        <dd>{app.studio.list.length}</dd>
        {used !== null && (
          <>
            <dt>Zajęte miejsce</dt>
            <dd>{size(used)}</dd>
          </>
        )}
        <dt>Poziom telefonu</dt>
        <dd>
          dźwięk {app.core.device.audio + 1}/4, obraz {app.core.device.visual + 1}/4
        </dd>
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
      </dl>

      <Head topic="report">Informacje</Head>
      <p>
        FLUXORA {__APP_VERSION__}
        {host === 'claude' ? ', artefakt' : ''}. Autor: karlbyte. Aplikacja działa bez internetu i niczego nie wysyła.
      </p>
      <Button className="wide" onClick={() => void app.copyReport()}>
        Skopiuj raport dla twórcy
      </Button>
    </>
  );
}
