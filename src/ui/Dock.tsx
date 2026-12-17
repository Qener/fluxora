import { type PointerEvent as Ptr, useRef } from 'react';
import { useApp, useFrame } from './context.ts';
import { HOME, type TabId } from './controller.ts';
import { clock } from './format.ts';
import { Icon, IconButton } from './Icon.tsx';
import { MotionKey } from './MotionTab.tsx';

/** Przeciąganie menu za strzałkę lub za nagłówek: zmienia wysokość, a ruch na sam dół je chowa. */
export function usePanelDrag(onTap?: () => void) {
  const app = useApp();
  const from = useRef<{ y: number; f: number; keep: number; moved: boolean; last: number } | null>(null);
  const end = () => {
    const o = from.current;
    from.current = null;
    document.body.classList.remove('drag');
    if (!o) return;
    if (!o.moved) return onTap?.();
    if (o.last < 0.28) {
      app.resizePanel(o.keep, true);
      app.close();
    } else app.resizePanel(app.state.panel, true);
  };
  return {
    onPointerDown: (e: Ptr<HTMLElement>) => {
      if (!onTap && (e.target as Element).closest('button')) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      from.current = { y: e.clientY, f: app.open ? app.state.panel : 0, keep: app.state.panel, moved: false, last: 1 };
    },
    onPointerMove: (e: Ptr<HTMLElement>) => {
      const o = from.current;
      if (!o) return;
      const d = o.y - e.clientY;
      if (!o.moved && Math.abs(d) < 8) return;
      if (!o.moved) {
        o.moved = true;
        document.body.classList.add('drag');
        if (!app.open) app.show(app.tab);
      }
      o.last = o.f + d / innerHeight;
      app.resizePanel(o.last);
    },
    onPointerUp: end,
    onPointerCancel: () => {
      from.current = null;
      document.body.classList.remove('drag');
    }
  };
}

const LOOP = { empty: 'Pętla', armed: 'Graj!', rec: 'Zamknij', over: 'Koniec', play: 'Wyłącz', stop: 'Włącz' };

/** Rząd pętli w dolnym pasku. Pojawia się razem z pętlą i niczego nie zasłania. */
function LoopRow() {
  const app = useApp();
  const l = app.core.looper;
  const bar = useRef<HTMLElement>(null);
  const busy = l.state === 'rec' || l.state === 'over';
  useFrame(app, () => {
    if (bar.current)
      bar.current.style.transform = `scaleX(${l.state === 'stop' ? 0 : busy && !l.len ? 1 : l.progress})`;
  });
  return (
    <div id="looprow" role="group" aria-label="Pętla" data-s={l.state}>
      <i ref={bar} />
      <small>
        {l.state === 'rec'
          ? 'Nagrywam pętlę'
          : l.state === 'over'
            ? 'Nagrywam warstwę'
            : (l.state === 'stop' ? 'Wyłączona' : 'Pętla gra') +
              (l.layers.length > 1 ? `, ${l.layers.length} warstwy` : '')}
      </small>
      {busy ? (
        <button type="button" onClick={() => l.cancel()}>
          Anuluj
        </button>
      ) : (
        <>
          <button type="button" onClick={() => app.dubLoop()}>
            Dograj
          </button>
          {l.layers.length > 1 && (
            <button type="button" aria-label="Usuń ostatnią warstwę" onClick={() => l.remove(l.layers.length - 1)}>
              Cofnij
            </button>
          )}
          <button type="button" aria-label="Usuń całą pętlę" onClick={() => l.reset()}>
            Usuń
          </button>
        </>
      )}
    </div>
  );
}

export function Dock() {
  const app = useApp();
  const looper = app.core.looper;
  const { studio } = app;
  const flip = () => (app.open ? app.close() : app.show(app.tab));
  const drag = usePanelDrag(flip);
  const on = (t: TabId) => (app.open && HOME[app.tab] === t ? 'sel' : '');
  return (
    <>
      <nav id="dock" aria-label="Sterowanie" inert={!app.started || app.clean}>
        <button
          type="button"
          id="grip"
          aria-label={app.open ? 'Schowaj menu' : 'Wysuń menu'}
          aria-expanded={app.open}
          {...drag}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') flip();
          }}
        >
          <span>
            <Icon name="down" />
            {app.open ? 'Schowaj' : 'Menu'}
          </span>
        </button>
        <MotionKey />
        {app.looping && <LoopRow />}
        <div className="keys">
          <button id="sound" type="button" className={on('library')} onClick={() => app.toggle('library')}>
            <Icon name="note" />
            <small>Brzmienia</small>
          </button>
          <button id="tune" type="button" className={on('easy')} onClick={() => app.toggle('easy')}>
            <Icon name="tune" />
            <small>Stwórz</small>
          </button>
          <button id="look" type="button" className={on('look')} onClick={() => app.toggle('look')}>
            <i className="orb" />
            <small>Obraz</small>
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
          <button id="more" type="button" className={on('more')} onClick={() => app.toggle('more')}>
            <Icon name="more" />
            <small>Więcej</small>
          </button>
        </div>
      </nav>
    </>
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
