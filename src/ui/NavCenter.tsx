import { type CSSProperties, useState } from 'react';
import type { EngineId } from '../engine/types.ts';
import { useApp } from './context.ts';
import { Item, Select, Slider } from './controls.tsx';
import { find, type Found, type Hit } from './find.ts';
import { Icon, type IconName, IconButton } from './Icon.tsx';
import { type ModuleId, MODULES, tabDef, tabsOf } from './nav.ts';
import { ENGINE_PARAMS, isParam } from './params.ts';

const COLOR: Record<ModuleId, string> = {
  sounds: 'var(--cyan)',
  create: 'var(--violet)',
  motion: 'var(--magenta)',
  look: 'var(--teal)',
  studio: 'var(--bad)',
  settings: 'var(--dim)'
};
const SOURCE = new Set<string>(Object.values(ENGINE_PARAMS).flat());

/** Trafienie wyszukiwarki. Suwak i lista działają od razu tutaj, reszta gra albo prowadzi na miejsce. */
function Result({ h }: { h: Hit }) {
  const app = useApp();
  const { what: w, name, where } = h;
  if (w.kind === 'param') return isParam(w.id) ? <Slider id={w.id} /> : <Select id={w.id} />;
  const s = app.state;
  const on =
    w.kind === 'sound'
      ? w.id === 's:' + s.presetId || (!s.presetId && s.layers.length === 1 && w.id === 'i:' + s.layer.inst)
      : w.kind === 'rack'
        ? w.id === s.rack
        : w.kind === 'theme'
          ? s.pinVis && w.id === s.theme
          : w.kind === 'mode' && w.id === s.mode;
  const go = () => {
    if (w.kind === 'tab') app.show(w.id);
    else if (w.kind === 'feature') app.show(w.tab, w.id);
    else if (w.kind === 'rack') app.settings.setRack(w.id);
    else if (w.kind === 'theme') app.settings.setTheme(w.id);
    else if (w.kind === 'mode') app.settings.setMode(w.id);
    else if (w.id[0] === 's') app.loadSet(w.id.slice(2));
    else app.playInst(w.id.slice(2));
  };
  return <Item name={name} text={where} on={on} onClick={go} />;
}

/** Menu nad polem gry: wyszukiwarka i lista modułów. Każda strona jest widoczna od razu, bez wchodzenia do modułu. */
export function NavCenter() {
  const app = useApp();
  return app.nav ? <Nav /> : null;
}
function Nav() {
  const app = useApp();
  const [q, setQ] = useState('');
  const { auto } = app.core;
  // parametry innej techniki syntezy teraz nic nie zmieniają
  const active = ENGINE_PARAMS[app.state.patch.eng as EngineId] as readonly string[];
  const idle = (w: Found) => w.kind === 'param' && SOURCE.has(w.id) && !active.includes(w.id);
  const hits = find(q, idle);
  const act = (icon: IconName, name: string, on: boolean, f: () => void) => (
    <button
      type="button"
      className={on ? 'sel' : ''}
      aria-pressed={on}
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
      <div className="box">
        <header>
          <input
            type="search"
            id="find"
            placeholder="Szukaj: pogłos, tempo, harfa…"
            aria-label="Szukaj funkcji i brzmień"
            autoComplete="off"
            enterKeyHint="search"
            value={q}
            onChange={(e) => setQ(e.currentTarget.value)}
          />
          <IconButton icon="help" label="Pomoc" onClick={() => app.help.showManual(true)} />
          <IconButton icon="close" label="Wróć do grania" onClick={() => app.setNav(false)} />
        </header>
        {q.trim() ? (
          <div className="scroll">
            {hits.map((h) => (
              <Result key={h.what.kind + h.what.id} h={h} />
            ))}
            {!hits.length && <p>Nic nie pasuje. Spróbuj krótszego słowa.</p>}
          </div>
        ) : (
          <div className="scroll">
            {(Object.keys(MODULES) as ModuleId[]).map((id) => (
              <section key={id} style={{ '--c': COLOR[id] } as CSSProperties} aria-label={MODULES[id].name}>
                <b>
                  <Icon name={MODULES[id].icon} />
                  {MODULES[id].name}
                </b>
                <div className="strip">
                  {tabsOf(id).map((t) => (
                    <button key={t} type="button" data-tab={t} onClick={() => app.show(t)}>
                      {tabDef(t).name}
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <div className="strip now">
              {act('lock', 'Trzymaj nuty', app.state.hold, () => app.hold(!app.state.hold))}
              {act('auto', 'Gra sama', auto.on, () => app.autoplay())}
              {act('hide', 'Schowaj przyciski', false, () => app.setClean(true))}
              {act('play', 'Relaks', false, () => app.startRelax())}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
