import { SCALES } from '../engine/mapping.ts';
import { ROOTS } from '../engine/util.ts';
import { useApp } from './context.ts';
import { Icon } from './Icon.tsx';

/** Górny pasek: menu, bieżące brzmienie, stan kontrolerów i ustawienia. */
export function TopBar() {
  const app = useApp();
  const { engine, devices } = app.core.motion;
  const live = engine.hands.filter((h) => h.live).length;
  const busy = devices.list.some((d) => d.status === 'connecting' || d.status === 'starting' || d.status === 'wait');
  const { tonal } = app.state;
  return (
    <header id="top" inert={!app.started || app.clean}>
      <button type="button" id="menu" aria-label="Menu" onClick={() => app.setNav(true)}>
        <Icon name="menu" />
      </button>
      <button
        type="button"
        id="name"
        aria-label={'Brzmienie: ' + app.soundName()}
        onClick={() => app.toggle('library')}
      >
        <i className="orb" />
        <span>
          <b>{app.soundName()}</b>
          <small>
            {ROOTS[tonal.root]} {SCALES[tonal.scale]?.[0].toLowerCase()}
          </small>
        </span>
      </button>
      <button
        type="button"
        id="link"
        className={(live ? 'live' : '') + (busy ? ' busy' : '')}
        aria-label={'Kontrolery TRIKI, połączone: ' + live}
        onClick={() => app.show('pads')}
      >
        <Icon name="bt" />
        <span>
          {engine.hands.map((h) => (
            <i key={h.side} style={h.live ? { background: engine.cfg(h).color } : undefined} />
          ))}
        </span>
      </button>
      <button type="button" id="gear" aria-label="Ustawienia" onClick={() => app.show('setup')}>
        <Icon name="gear" />
      </button>
    </header>
  );
}
