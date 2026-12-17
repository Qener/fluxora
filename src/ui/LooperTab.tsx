import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { Looper, LoopLayer, LoopOptions } from '../engine/looper.ts';
import { useApp, useFrame } from './context.ts';
import { Button, Choice, Field, Fold, Head, Info, Slider, Switch } from './controls.tsx';
import { loopText } from './Dock.tsx';
import { Icon, IconButton } from './Icon.tsx';

// Looper: transport, ścieżki na osi czasu i zapis pętli do Studia.

const taktow = (n: number) => n + (n === 1 ? ' takt' : n < 5 ? ' takty' : ' taktów');

/** Linia pokazująca, w którym miejscu pętli jest odtwarzanie. */
function NowLine() {
  const app = useApp();
  const ref = useRef<HTMLElement>(null);
  const l = app.core.looper;
  useFrame(app, () => {
    if (!ref.current) return;
    const on = l.state === 'play' || l.state === 'over';
    ref.current.style.opacity = on ? '1' : '0';
    if (on) ref.current.style.left = l.progress * 100 + '%';
  });
  return <i className="now-line" ref={ref} />;
}
function Lane({ l, x, i }: { l: Looper; x: LoopLayer; i: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current;
    const g = c?.getContext('2d');
    if (!c || !g || !l.len) return;
    g.clearRect(0, 0, c.width, c.height);
    g.lineCap = 'round';
    g.strokeStyle = x.color;
    const X = (b: number) => (b / l.len) * c.width;
    const Y = (u: number) => c.height - 10 - u * (c.height - 20);
    for (const s of x.strokes)
      // nuta, która przechodzi przez koniec pętli, rysuje się też na początku
      for (const shift of [0, -l.len])
        for (let k = 1; k < Math.max(2, s.ev.length); k++) {
          const a = s.ev[k - 1];
          const b = s.ev[Math.min(k, s.ev.length - 1)];
          if (s.s + b[0] + shift < 0 || s.s + a[0] + shift > l.len) continue;
          g.lineWidth = 4 + a[2] * 7;
          g.beginPath();
          g.moveTo(X(s.s + a[0] + shift), Y(a[1]));
          g.lineTo(X(s.s + b[0] + shift) + 0.1, Y(b[1]));
          g.stroke();
        }
  }, [x, x.strokes, l.len]);
  const beats = Array.from({ length: Math.max(0, l.len / 4 - 1) }, (_, n) => ((n + 1) * 4) / l.len);
  return (
    <div className="tl" aria-label={`Nuty ścieżki ${i + 1}`} role="img">
      <canvas ref={cv} width={900} height={88} className={l.audible(x) ? '' : 'off'} />
      {beats.map((b) => (
        <u key={b} style={{ left: b * 100 + '%' }} />
      ))}
      <NowLine />
    </div>
  );
}
const pct = (v: number) => Math.round(v * 100) + '%';
function Row({ x, i }: { x: LoopLayer; i: number }) {
  const app = useApp();
  const l = app.core.looper;
  const [open, setOpen] = useState(false);
  const idle = l.state === 'play' || l.state === 'stop';
  const status = !l.audible(x)
    ? x.mute
      ? 'wyciszona'
      : 'czeka: solo na innej'
    : l.state === 'stop'
      ? 'gotowa'
      : 'gra';
  const range = (
    id: string,
    label: string,
    v: number,
    min: number,
    max: number,
    show: string,
    f: (v: number) => void
  ) => (
    <div className="sl">
      <div className="hd">
        <label htmlFor={id + i}>{label}</label>
        <output className="val">{show}</output>
      </div>
      <input
        type="range"
        id={id + i}
        min={min * 100}
        max={max * 100}
        value={Math.round(v * 100)}
        style={{ '--v': ((v - min) / (max - min)) * 100 + '%' } as CSSProperties}
        onChange={(e) => f(Number(e.currentTarget.value) / 100)}
      />
    </div>
  );
  return (
    <section className={'trk' + (l.audible(x) ? '' : ' off')} style={{ '--c': x.color } as CSSProperties}>
      <header>
        <span>
          <b>
            {i + 1}. {x.name}
          </b>
          <small>
            {status}, nuty: {x.strokes.length}
          </small>
        </span>
        <button
          type="button"
          className={'tog' + (x.mute ? ' m' : '')}
          aria-pressed={x.mute}
          aria-label={`Wycisz ścieżkę ${i + 1}`}
          onClick={() => l.mute(i)}
        >
          M
        </button>
        <button
          type="button"
          className={'tog' + (x.solo ? ' s' : '')}
          aria-pressed={x.solo}
          aria-label={`Solo ścieżki ${i + 1}`}
          onClick={() => l.edit(i, { solo: !x.solo })}
        >
          S
        </button>
        <IconButton
          icon={open ? 'close' : 'down'}
          label={open ? 'Schowaj ustawienia ścieżki' : `Ustawienia ścieżki ${i + 1}`}
          onClick={() => setOpen(!open)}
        />
      </header>
      <Lane l={l} x={x} i={i} />
      {open && (
        <>
          <div className="grid">
            {range('lg', 'Głośność', x.gain, 0, 1.5, pct(x.gain), (gain) => l.edit(i, { gain }))}
            {range(
              'lp',
              'Panorama',
              x.pan,
              -1,
              1,
              Math.abs(x.pan) < 0.02 ? 'środek' : pct(Math.abs(x.pan)) + (x.pan < 0 ? ' L' : ' P'),
              (pan) => l.edit(i, { pan })
            )}
          </div>
          <div className="row">
            <input
              type="text"
              id={'ln' + i}
              maxLength={24}
              aria-label="Nazwa ścieżki"
              defaultValue={x.name}
              onBlur={(e) => l.edit(i, { name: e.currentTarget.value.trim() || x.name })}
            />
            <Button disabled={!idle} onClick={() => app.dubLoop(i)}>
              Nagraj od nowa
            </Button>
            <IconButton icon="trash" label={`Usuń ścieżkę ${i + 1}`} onClick={() => l.remove(i)} />
          </div>
        </>
      )}
    </section>
  );
}

export function LooperTab() {
  const app = useApp();
  const l = app.core.looper;
  const [times, setTimes] = useState(4);
  const busy = l.state === 'rec' || l.state === 'over' || l.state === 'armed' || l.state === 'count';
  const running = l.state === 'play' || l.state === 'over';
  const set = (o: Partial<LoopOptions>) => app.loopOptions(o);
  return (
    <>
      <div className="trans" role="group" aria-label="Transport loopera">
        <Button className={running ? 'on' : ''} disabled={!l.len} onClick={() => (running ? l.stop() : app.loop())}>
          <Icon name={running ? 'stop' : 'play'} />
          {running ? 'Stop' : 'Graj'}
        </Button>
        <Button
          className={busy && l.state !== 'over' ? 'hot' : ''}
          disabled={l.len > 0}
          onClick={() => app.loop()}
          label={l.state === 'rec' ? 'Zamknij pętlę' : busy ? 'Anuluj nagrywanie' : 'Nagraj pierwszą ścieżkę'}
        >
          <Icon name={l.state === 'rec' ? 'stop' : 'rec'} />
          {l.state === 'rec' ? 'Zamknij' : busy && l.state !== 'over' ? 'Anuluj' : 'Nagraj'}
        </Button>
        <Button
          className={l.state === 'over' ? 'hot' : ''}
          disabled={!l.len || (l.full && l.state !== 'over')}
          onClick={() => (l.state === 'over' ? app.loop() : app.dubLoop())}
        >
          <Icon name="dub" />
          {l.state === 'over' ? 'Koniec' : 'Dograj'}
        </Button>
        <Button disabled={!l.layers.length && !busy} onClick={() => l.undo()}>
          <Icon name="undo" />
          Cofnij
        </Button>
        <Button disabled={!l.canRestore || busy} onClick={() => l.restore()}>
          <Icon name="redo" />
          Ponów
        </Button>
      </div>
      <div className="bar">
        <b>
          {loopText(l)}
          {l.len > 0 && `, ${taktow(l.len / 4)}`}
        </b>
        <Info topic="looper" name="Looper" />
      </div>
      {l.layers.map((x, i) => (
        <Row key={x.lane} x={x} i={i} />
      ))}
      {!l.layers.length && !busy && (
        <p>Dotknij „Nagraj” i zagraj. Potem dogrywaj kolejne ścieżki, każdą innym brzmieniem.</p>
      )}
      {l.full && <p>To już {l.max} ścieżek, czyli tyle, ile ten telefon zagra bez zacięć.</p>}

      <Fold title="Tempo, metronom i długość" start>
        <div className="grid">
          <Slider id="bpm" />
          <Field
            id="loop.bars"
            label="Długość pętli"
            value={String(l.opts.bars)}
            options={[['0', 'Dowolna'], ...[1, 2, 4, 8].map((n) => [String(n), taktow(n)] as const)]}
            onChange={(v) => set({ bars: Number(v) as LoopOptions['bars'] })}
          />
          <Field
            id="loop.q"
            label="Wyrównaj nuty"
            value={String(l.opts.q)}
            options={[
              ['0', 'Nie'],
              ['1', 'Do ćwierćnut'],
              ['2', 'Do ósemek'],
              ['4', 'Do szesnastek']
            ]}
            onChange={(v) => set({ q: Number(v) as LoopOptions['q'] })}
          />
        </div>
        <Head topic="loop.count">Odliczanie</Head>
        <Choice
          value={String(l.opts.count)}
          options={[
            ['0', 'Od dotknięcia'],
            ['1', '1 takt'],
            ['2', '2 takty']
          ]}
          onChange={(v) => set({ count: Number(v) as LoopOptions['count'] })}
        />
        <Switch id="metro" label="Metronom" on={app.state.metro} onChange={(v) => app.settings.set('metro', v)} />
      </Fold>
      {l.layers.length > 0 && (
        <>
          <Head topic="loop.save">Zapisz pętlę</Head>
          <Choice
            value={String(times)}
            options={[1, 2, 4, 8].map((n) => [String(n), n + '×'] as const)}
            onChange={(v) => setTimes(Number(v))}
          />
          <div className="row">
            <Button className="grow on" disabled={busy} onClick={() => void app.saveLoop(times)}>
              Zapisz w Studio
            </Button>
            <Button disabled={busy} onClick={() => l.clear()}>
              Wyczyść
            </Button>
          </div>
        </>
      )}
      <Head>Gra sama</Head>
      <Switch id="auto" label="Auto" on={app.core.auto.on} onChange={() => app.autoplay()} />
    </>
  );
}
