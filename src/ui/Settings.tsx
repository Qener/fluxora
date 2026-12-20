import { useEffect, useState } from 'react';
import type { AppState, Density, Power, QualitySetting, TouchMode } from '../engine/types.ts';
import { type DeviceAudio, deviceAudio, host, updater } from '../platform/native.ts';
import { useApp } from './context.ts';
import { Button, Choice, Field, Fold, Head, Info, Switch } from './controls.tsx';
import { TOUCH } from './controller.ts';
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
      <div className="minis">
        <Button onClick={() => app.help.showManual(true)}>Pomoc</Button>
        <Button onClick={() => app.startTutor()}>Samouczek</Button>
        <Button onClick={() => void app.copyReport()}>Raport</Button>
      </div>
      {updater && <UpdateBox />}

      <Head>Gra</Head>
      <Field
        id="touch"
        label="Palec"
        value={s.touch}
        options={(Object.keys(TOUCH) as TouchMode[]).map((k) => [k, TOUCH[k][0]])}
        onChange={(v) => app.setTouch(v as TouchMode)}
      />
      <div className="sws2">
        <Switch id="hold" label="Trzymaj nuty" on={s.hold} onChange={(v) => app.hold(v)} />
        <Switch id="guides" label="Linie nut" on={s.guides} onChange={(v) => set('guides', v)} />
        <Switch id="tools" label="Przyciski gry" on={s.tools} onChange={(v) => set('tools', v)} />
        <Switch id="metro" label="Metronom" on={s.metro} onChange={(v) => set('metro', v)} />
      </div>

      <Head>Dźwięk i obraz</Head>
      <div className="sws2">
        <Switch id="sound" label="Dźwięk" on={s.sound} onChange={(v) => set('sound', v)} />
        <Switch id="visual" label="Obraz" on={s.visual} onChange={(v) => set('visual', v)} />
        <Switch id="listen" label="Podgląd" on={s.preview} onChange={(v) => set('preview', v)} />
        <Switch id="welcomeSound" label="Dźwięk startu" on={s.welcomeSound} onChange={(v) => set('welcomeSound', v)} />
        <Switch id="welcomeAnim" label="Animacja startu" on={s.welcomeAnim} onChange={(v) => set('welcomeAnim', v)} />
      </div>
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
          label="Jakość grafiki"
          value={s.quality}
          options={QUALITIES}
          onChange={(q) => app.quality(q as QualitySetting)}
        />
      </div>

      <Head topic="density">Wielkość przycisków</Head>
      <Choice<Density>
        value={s.density}
        options={[
          ['compact', 'Małe'],
          ['standard', 'Zwykłe'],
          ['large', 'Duże']
        ]}
        onChange={(v) => set('density', v)}
      />

      <Fold title="Pamięć i to urządzenie">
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
      </Fold>

      <p className="about">
        FLUXORA {__APP_VERSION__}
        {host === 'claude' ? ', artefakt' : ''}. Autor: karlbyte. Gra bez internetu.{' '}
        {updater ? 'Łączy się tylko z GitHubem, żeby sprawdzić nową wersję.' : 'Niczego nie wysyła.'}
        <Info topic="report" name="Raport dla twórcy" />
      </p>
    </>
  );
}

const mb = (n: number) => (n / 1e6).toFixed(1).replace('.', ',') + ' MB';
/** Nowa wersja: sprawdzenie, pobieranie z paskiem postępu i systemowa instalacja. */
function UpdateBox() {
  const app = useApp();
  const u = app.updates;
  const r = u.found;
  const busy = u.state === 'checking' || u.state === 'downloading';
  const line =
    {
      idle: 'Sprawdź, czy na GitHubie jest nowsza wersja.',
      checking: 'Sprawdzam…',
      none: 'Masz najnowszą wersję.',
      found: '',
      downloading: `Pobieram ${Math.round(u.progress * 100)}%`,
      ready: 'Pobrane i sprawdzone. Android zapyta o zgodę na instalację.',
      error: u.error
    }[u.state] || '';
  return (
    <div className="upd">
      <h2>
        Aktualizacja
        <Info topic="update" name="Aktualizacja" />
      </h2>
      {r && (u.state === 'found' || busy || u.state === 'ready') && (
        <p>
          <b>
            FLUXORA {r.version}
            {r.beta ? ' (próbna)' : ''}, {mb(r.size)}
          </b>
          {r.notes && '\n' + r.notes}
        </p>
      )}
      {line && <p>{line}</p>}
      {u.state === 'downloading' && <progress value={u.progress} max={1} />}
      <div className="minis">
        {r && u.state !== 'none' ? (
          <Button className="on" disabled={busy} onClick={() => void app.update()}>
            {u.state === 'ready' ? 'Zainstaluj' : 'Pobierz i zainstaluj'}
          </Button>
        ) : (
          <Button disabled={busy} onClick={() => void u.check()}>
            Sprawdź teraz
          </Button>
        )}
      </div>
      <div className="sws2">
        <Switch id="updAuto" label="Sprawdzaj" on={u.auto} onChange={(v) => u.set({ auto: v })} />
        <Switch id="updBeta" label="Wersje próbne" on={u.beta} onChange={(v) => u.set({ beta: v })} />
      </div>
    </div>
  );
}
