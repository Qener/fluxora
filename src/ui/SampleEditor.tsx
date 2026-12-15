import { useEffect, useRef, useState } from 'react';
import { PREFIX, SAMPLES } from '../engine/samples.ts';
import { clamp, noteName } from '../engine/util.ts';
import { micAllowed } from '../platform/native.ts';
import { useApp } from './context.ts';
import { Button, Controls, Head, Info, Switch } from './controls.tsx';
import { IconButton } from './Icon.tsx';

/** Wczytywanie własnego dźwięku i lista zapisanych sampli. */
export function SampleList() {
  const app = useApp();
  const file = useRef<HTMLInputElement>(null);
  const [sure, setSure] = useState('');
  const now = app.state.layer.patch.eng === 'sample' ? app.state.layer.patch.smp : '';
  return (
    <>
      <div className="row top">
        <Button
          className={'grow on' + (app.loadingSample ? ' wait' : '')}
          disabled={app.loadingSample}
          onClick={() => file.current?.click()}
        >
          {app.loadingSample ? 'Wczytuję…' : 'Wczytaj plik'}
        </Button>
        <Info topic="sample" name="Własny sampel" />
        {micAllowed() && (
          <>
            <Button
              className={'grow' + (app.micFrom !== null ? ' hot' : '')}
              disabled={app.loadingSample || app.micFrom === 0}
              onClick={() => void app.recordSample()}
            >
              {app.micFrom ? 'Zakończ' : 'Nagraj mikrofonem'}
            </Button>
            <Info topic="mic" name="Nagrywanie mikrofonem" />
          </>
        )}
        <input
          ref={file}
          type="file"
          id="sample-file"
          accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac"
          hidden
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (f) void app.loadSample(f);
          }}
        />
      </div>
      {!SAMPLES.list.length && <p>Może to być głos, stuknięcie w stół albo fragment nagrania. Zagrasz nim melodię.</p>}
      {SAMPLES.list.map((s) => (
        <div key={s.id} className={'card-row' + (s.id === now ? ' sel' : '')}>
          <button type="button" aria-pressed={s.id === now} onClick={() => app.settings.solo(PREFIX + s.id)}>
            <span>
              <b>{s.name}</b>
              <small>
                {(s.data.length / s.sr).toFixed(1).replace('.', ',')} s,{' '}
                {s.root === null ? 'bez wyraźnej nuty' : 'nuta ' + noteName(Math.round(s.root))}
              </small>
            </span>
          </button>
          {sure === s.id ? (
            <Button className="mini hot" onClick={() => void app.removeSample(s.id)}>
              Usuń
            </Button>
          ) : (
            <IconButton icon="close" label={'Usuń ' + s.name} onClick={() => setSure(s.id)} />
          )}
        </div>
      ))}
    </>
  );
}

/** Wykres z przeciąganymi brzegami i ustawienia bieżącego sampla. */
export function SampleEditor() {
  const app = useApp();
  const { patch } = app.state;
  const s = patch.eng === 'sample' ? SAMPLES.map.get(patch.smp) : undefined;
  const cv = useRef<HTMLCanvasElement>(null);
  const grab = useRef<'smS' | 'smE' | null>(null);
  useEffect(() => {
    const c = cv.current;
    const g = c?.getContext('2d');
    if (!c || !g || !s) return;
    const { width: w, height: h } = c;
    const style = getComputedStyle(document.documentElement);
    const color = style.getPropertyValue('--a') || '#28c9ff';
    g.clearRect(0, 0, w, h);
    const step = s.data.length / w;
    for (let x = 0; x < w; x += 4) {
      let m = 0;
      for (let i = Math.floor(x * step); i < (x + 4) * step; i += Math.max(1, Math.floor(step / 16)))
        m = Math.max(m, Math.abs(s.data[i] ?? 0));
      const on = x / w >= patch.smS && x / w <= patch.smE;
      c.style.color = color;
      g.fillStyle = on ? getComputedStyle(c).color : 'rgba(255,255,255,.2)';
      const y = Math.max(2, m * h * 0.92);
      g.fillRect(x, (h - y) / 2, 3, y);
    }
  }, [s, patch.smS, patch.smE, app.state.vis.pal.join()]);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'center' });
  }, [s?.id]);
  if (!s) return null;
  const move = (x: number) => {
    const r = cv.current!.getBoundingClientRect();
    const u = clamp((x - r.left) / r.width);
    const k = (grab.current ??= Math.abs(u - patch.smS) <= Math.abs(u - patch.smE) ? 'smS' : 'smE');
    app.settings.set('patch.' + k, k === 'smS' ? Math.min(u, patch.smE - 0.01) : Math.max(u, patch.smS + 0.01));
  };
  return (
    <>
      <Head>Wybierz fragment</Head>
      <div
        ref={box}
        className="wave"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e.clientX);
        }}
        onPointerMove={(e) => {
          if (grab.current) move(e.clientX);
        }}
        onPointerUp={() => (grab.current = null)}
        onPointerCancel={() => (grab.current = null)}
      >
        <canvas ref={cv} width={640} height={150} />
        <i style={{ left: patch.smS * 100 + '%' }} />
        <i style={{ left: patch.smE * 100 + '%' }} />
      </div>
      <div className="tm">
        <small>Przeciągnij brzegi</small>
        <small>{(((patch.smE - patch.smS) * s.data.length) / s.sr).toFixed(2).replace('.', ',')} s</small>
      </div>
      <div className="grid one">
        <Switch
          id="patch.smM"
          label="Ziarna: palec w górę przesuwa nagranie"
          on={patch.smM === 'grain'}
          onChange={(v) => app.settings.set('patch.smM', v ? 'grain' : 'once')}
        />
        {patch.smM !== 'grain' && (
          <Switch
            id="patch.smL"
            label="Powtarzaj, dopóki trzymam palec"
            on={patch.smL}
            onChange={(v) => app.settings.set('patch.smL', v)}
          />
        )}
        <Switch id="patch.smV" label="Graj od tyłu" on={patch.smV} onChange={(v) => app.settings.set('patch.smV', v)} />
        <Switch
          id="patch.smK"
          label="Palec zmienia wysokość"
          on={patch.smK}
          onChange={(v) => app.settings.set('patch.smK', v)}
        />
      </div>
      <Controls
        ids={
          patch.smM === 'grain'
            ? ['patch.gS', 'patch.gD', 'patch.gJ', 'patch.smT', 'patch.a', 'patch.r']
            : ['patch.smT', 'patch.smC', 'patch.a', 'patch.r']
        }
      />
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          void app.renameSample(s.id, (e.currentTarget.elements.namedItem('sample-name') as HTMLInputElement).value);
        }}
      >
        <input
          type="text"
          id="sample-name"
          name="sample-name"
          key={s.id + s.name}
          maxLength={28}
          defaultValue={s.name}
          aria-label="Nazwa sampla"
        />
        <button type="submit" className="btn">
          Zmień nazwę
        </button>
      </form>
    </>
  );
}
