import { useRef } from 'react';
import { MODES } from '../engine/presets.ts';
import { useApp, useFrame } from './context.ts';
import { clock } from './format.ts';
import { Icon, IconButton } from './Icon.tsx';

export function Dock() {
  const app = useApp();
  const ring = useRef<SVGCircleElement>(null);
  const looper = app.core.looper;
  useFrame(app, () => {
    if (ring.current) ring.current.style.strokeDashoffset = String(100 - 100 * looper.progress);
  });
  const { state, studio } = app;
  const tuning = app.open && app.tab !== 'presets' && app.tab !== 'studio';
  return (
    <nav id="dock" aria-label="Sterowanie" inert={!app.started || app.clean}>
      <button
        id="sound"
        type="button"
        className={app.open && app.tab === 'presets' ? 'sel' : ''}
        onClick={() => app.toggle('presets')}
      >
        <i className="orb" />
        <span>
          <b>{app.soundName()}</b>
          <small>{(state.presetId ? MODES[state.mode].name : 'tryb') + (state.dirty ? ', zmieniony' : '')}</small>
        </span>
      </button>
      <button id="loop" type="button" aria-label="Looper" data-s={looper.state} onClick={() => app.loop()}>
        <Icon name="loop" />
        <svg className="ring" viewBox="0 0 44 44" aria-hidden="true">
          <circle ref={ring} cx="22" cy="22" r="20" pathLength={100} />
        </svg>
      </button>
      <IconButton
        icon="rec"
        label={studio.recording ? 'Zakończ nagranie' : 'Nagraj'}
        className={studio.recording ? 'live' : ''}
        onClick={() => void app.record()}
      />
      <IconButton
        icon="studio"
        label="Studio: nagrania"
        className={app.open && app.tab === 'studio' ? 'sel' : ''}
        onClick={() => app.toggle('studio')}
      />
      <IconButton
        icon="auto"
        label="Auto: gra samo"
        className={app.core.auto.on ? 'sel' : ''}
        onClick={() => app.autoplay()}
      />
      <IconButton
        icon="tune"
        label="Ustawienia"
        className={tuning ? 'sel' : ''}
        onClick={() => (tuning ? app.close() : app.show('mode'))}
      />
      <IconButton icon="hide" label="Ukryj interfejs" className="" onClick={() => app.setClean(true)} />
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
