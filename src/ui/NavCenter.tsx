import type { CSSProperties } from 'react';
import { useApp } from './context.ts';
import { Icon, type IconName, IconButton } from './Icon.tsx';
import { homeOf, type ModuleId, MODULES, SHORTCUTS } from './nav.ts';

const COLOR: Record<ModuleId, string> = {
  sounds: 'var(--cyan)',
  create: 'var(--violet)',
  motion: 'var(--magenta)',
  look: 'var(--teal)',
  studio: 'var(--bad)',
  settings: 'var(--dim)'
};

/** Centrum nawigacji: każdy moduł jednym dotknięciem. Znika od razu po wyborze, a muzyka gra dalej. */
export function NavCenter() {
  const app = useApp();
  if (!app.nav) return null;
  const { auto } = app.core;
  const act = (icon: IconName, name: string, on: boolean, f: () => void) => (
    <button
      key={name}
      type="button"
      className={on ? 'on' : ''}
      onClick={() => {
        app.setNav(false);
        f();
      }}
    >
      <Icon name={icon} />
      {name}
    </button>
  );
  return (
    <div id="nav" role="dialog" aria-label="Menu" onClick={(e) => e.target === e.currentTarget && app.setNav(false)}>
      <header>
        <h1>Menu</h1>
        <IconButton icon="help" label="Pomoc" onClick={() => app.help.showManual(true)} />
        <IconButton icon="close" label="Wróć do grania" onClick={() => app.setNav(false)} />
      </header>
      <div className="tiles">
        {(Object.keys(MODULES) as ModuleId[]).map((id) => (
          <button
            key={id}
            type="button"
            style={{ '--c': COLOR[id] } as CSSProperties}
            onClick={() => app.show(homeOf(id), 'full')}
          >
            <Icon name={MODULES[id].icon} />
            <span>
              <b>{MODULES[id].name}</b>
              <small>{MODULES[id].d}</small>
            </span>
          </button>
        ))}
      </div>
      <h2>Na skróty</h2>
      <div className="quick">
        {SHORTCUTS.map(([id, name, icon]) => act(icon, name, false, () => app.show(id, 'full')))}
      </div>
      <h2>Podczas grania</h2>
      <div className="quick">
        {act('hide', 'Schowaj przyciski', false, () => app.setClean(true))}
        {act('auto', auto.on ? 'Wyłącz Auto' : 'Niech gra samo', auto.on, () => app.autoplay())}
        {act('lock', 'Podtrzymaj nuty', app.state.hold, () => app.hold(!app.state.hold))}
        {act('play', 'Relaks', false, () => app.startRelax())}
      </div>
    </div>
  );
}
