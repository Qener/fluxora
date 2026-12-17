import { type PointerEvent as Ptr, useRef } from 'react';
import { useApp, useFrame } from './context.ts';
import type { Looper, LooperState } from '../engine/looper.ts';
import { clock } from './format.ts';
import { Icon, IconButton } from './Icon.tsx';
import { tabDef, type TabId } from './nav.ts';

/** Uchwyt szybkiego panelu: przeciąganie zmienia wysokość, do góry otwiera pełny ekran, a w dół chowa. */
export function usePanelDrag() {
  const app = useApp();
  const from = useRef<{ y: number; f: number; keep: number; moved: boolean; last: number } | null>(null);
  const end = () => {
    const o = from.current;
    from.current = null;
    document.body.classList.remove('drag');
    if (!o) return;
    if (!o.moved) return app.close();
    if (o.last < 0.3) {
      app.resizePanel(o.keep, true);
      app.close();
    } else if (o.last > 0.86) {
      app.resizePanel(o.keep, true);
      app.expand();
    } else app.resizePanel(app.state.panel, true);
  };
  return {
    onPointerDown: (e: Ptr<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      from.current = { y: e.clientY, f: app.state.panel, keep: app.state.panel, moved: false, last: app.state.panel };
    },
    onPointerMove: (e: Ptr<HTMLElement>) => {
      const o = from.current;
      if (!o) return;
      const d = o.y - e.clientY;
      if (!o.moved && Math.abs(d) < 8) return;
      o.moved = true;
      document.body.classList.add('drag');
      o.last = o.f + d / innerHeight;
      app.resizePanel(o.last);
    },
    onPointerUp: end,
    onPointerCancel: () => {
      from.current = null;
      document.body.classList.remove('drag');
    },
    onKeyDown: (e: { key: string }) => {
      if (e.key === 'Enter' || e.key === ' ') app.close();
    }
  };
}

const LOOP: Record<LooperState, string> = {
  empty: 'Pętla',
  armed: 'Graj!',
  count: 'Odliczam',
  rec: 'Zamknij',
  over: 'Koniec',
  play: 'Wyłącz',
  stop: 'Włącz'
};

/** Rząd pętli nad dolnym paskiem. Pojawia się razem z pętlą i daje jej podstawowe funkcje bez otwierania panelu. */
function LoopRow() {
  const app = useApp();
  const l = app.core.looper;
  const bar = useRef<HTMLElement>(null);
  const busy = l.state === 'rec' || l.state === 'over' || l.state === 'count' || l.state === 'armed';
  useFrame(app, () => {
    if (bar.current)
      bar.current.style.transform = `scaleX(${l.state === 'stop' || l.state === 'armed' ? 0 : l.progress})`;
  });
  return (
    <div id="looprow" role="group" aria-label="Pętla" data-s={l.state}>
      <i ref={bar} />
      <small>{loopText(l)}</small>
      {busy ? (
        <button type="button" onClick={() => l.cancel()}>
          Anuluj
        </button>
      ) : (
        <>
          <button type="button" disabled={l.full} onClick={() => app.dubLoop()}>
            Dograj
          </button>
          <button type="button" onClick={() => l.undo()}>
            Cofnij
          </button>
        </>
      )}
      <button type="button" aria-label="Ścieżki i ustawienia pętli" onClick={() => app.show('looper', 'sheet')}>
        Ścieżki
      </button>
    </div>
  );
}
/** Stan pętli jednym zdaniem. */
export function loopText(l: Looper) {
  const n = l.layers.length;
  return {
    empty: 'Pusta',
    armed: 'Zagraj, a zacznę',
    count: 'Za chwilę nagrywam',
    rec: 'Nagrywam',
    over: 'Dogrywam',
    play: n > 1 ? `Warstwy: ${n}` : 'Pętla gra',
    stop: 'Wyłączona'
  }[l.state];
}

/** Dolny pasek: pięć funkcji używanych podczas grania. */
export function Dock() {
  const app = useApp();
  const looper = app.core.looper;
  const { studio } = app;
  const on = (t: TabId) =>
    app.open && !app.full && (app.tab === t || tabDef(app.tab).module === tabDef(t).module) ? 'sel' : '';
  return (
    <nav id="dock" aria-label="Granie" inert={!app.started || app.clean}>
      {app.looping && <LoopRow />}
      <div className="keys">
        <button id="sound" type="button" className={on('library')} onClick={() => app.toggle('library')}>
          <Icon name="note" />
          <small>Brzmienia</small>
        </button>
        <button id="fx" type="button" className={on('qfx')} onClick={() => app.toggle('qfx')}>
          <Icon name="fx" />
          <small>Efekty</small>
        </button>
        <button id="motion" type="button" className={on('qmotion')} onClick={() => app.toggle('qmotion')}>
          <Icon name="motion" />
          <small>Motion</small>
        </button>
        <button
          id="loop"
          type="button"
          data-s={looper.state}
          aria-pressed={app.looping ? looper.state !== 'stop' : undefined}
          onClick={() => app.loop()}
        >
          <Icon name="loop" />
          <small>{LOOP[looper.state]}</small>
        </button>
        <button id="rec" type="button" className={studio.recording ? 'live' : ''} onClick={() => void app.record()}>
          <Icon name={studio.recording ? 'stop' : 'rec'} />
          <small>{studio.recording ? 'Stop' : 'Nagraj'}</small>
        </button>
      </div>
    </nav>
  );
}

/** Pasek transportu: widoczny tylko wtedy, gdy coś się nagrywa lub gra. */
export function Deck() {
  const app = useApp();
  const time = useRef<HTMLElement>(null);
  const { studio } = app;
  const { player, mode, paused, recording } = studio;
  const film = mode === 'film';
  useFrame(app, () => {
    if (!time.current) return;
    const total = !recording && player.s ? ' / ' + clock(player.s.dur) : '';
    const text = clock(studio.time()) + total;
    if (time.current.textContent !== text) time.current.textContent = text;
  });
  if (mode === 'save')
    return (
      <div id="deck" role="status">
        <small>Zapisuję…</small>
      </div>
    );
  if (recording || film)
    return (
      <div id="deck" role="group" aria-label="Nagrywanie">
        <i className={'dot' + (paused ? ' off' : '')} />
        <small>
          {paused
            ? 'Pauza'
            : film
              ? 'Film'
              : mode === 'over'
                ? 'Warstwa'
                : studio.filming
                  ? 'Nagranie i film'
                  : 'Nagranie'}
        </small>
        <b ref={time} />
        <IconButton
          icon={paused ? (film ? 'play' : 'rec') : 'pause'}
          label={paused ? 'Wznów' : 'Pauza'}
          className={paused && !film ? 'red' : ''}
          onClick={() => app.playPause()}
        />
        <IconButton
          icon="stop"
          label={film ? 'Przerwij' : 'Zakończ'}
          className=""
          onClick={() => void (film ? studio.stop() : app.finish())}
        />
      </div>
    );
  if (player.state === 'stop' || !player.s) return null;
  const s = player.s;
  return (
    <div id="deck" role="group" aria-label="Odtwarzanie">
      <IconButton
        icon={player.state === 'play' ? 'pause' : 'play'}
        label={player.state === 'play' ? 'Pauza' : 'Odtwórz'}
        className=""
        onClick={() => app.playPause()}
      />
      <b ref={time} />
      <IconButton
        icon="loop"
        label="Zapętlaj"
        className={player.loop ? 'sel' : ''}
        onClick={() => app.loopSession(s)}
      />
      <IconButton icon="rec" label="Dograj warstwę" className="red" onClick={() => app.overdub(s)} />
      <IconButton icon="stop" label="Zatrzymaj" className="" onClick={() => player.stop()} />
    </div>
  );
}
