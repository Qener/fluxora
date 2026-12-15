import { type JSX, useEffect, useLayoutEffect, useRef } from 'react';
import { AppContext, useApp } from './context.ts';
import type { AppController, TabId } from './controller.ts';
import { Deck, Dock } from './Dock.tsx';
import { accent, orb } from './format.ts';
import { IconButton } from './Icon.tsx';
import { DeviceTab, FxTab, LooperTab, ModeTab, PresetsTab, SoundTab, VisTab } from './SoundTabs.tsx';
import { StageOverlay } from './StageOverlay.tsx';
import { StudioTab } from './StudioTab.tsx';

const TABS: [TabId, string, () => JSX.Element][] = [
  ['presets', 'Presety', PresetsTab],
  ['studio', 'Studio', StudioTab],
  ['mode', 'Tryb i skala', ModeTab],
  ['sound', 'Dźwięk', SoundTab],
  ['fx', 'Efekty', FxTab],
  ['vis', 'Obraz', VisTab],
  ['looper', 'Looper i tempo', LooperTab],
  ['device', 'Telefon', DeviceTab]
];

export function App({ app }: { app: AppController }) {
  return (
    <AppContext.Provider value={app}>
      <Shell />
    </AppContext.Provider>
  );
}

function Shell() {
  const app = useApp();
  const { vis, visual } = app.state;
  useLayoutEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--a', accent(vis.pal));
    root.setProperty('--orb', orb(vis.pal));
    root.setProperty('--bg', vis.bg);
  }, [vis.pal.join(), vis.bg]);
  useLayoutEffect(() => {
    const c = document.body.classList;
    c.toggle('intro', !app.started);
    c.toggle('open', app.open);
    c.toggle('clean', app.clean);
    c.toggle('relax', app.relax);
    document.querySelector('#stage')?.classList.toggle('flat', !visual);
  });
  return (
    <>
      <StageOverlay />
      <Intro />
      <div id="breath" aria-hidden="true" />
      <Dock />
      {app.clean && <button id="back" type="button" aria-label="Pokaż interfejs" onClick={() => app.setClean(false)} />}
      <Deck />
      <div id="toast" role="status" className={app.toastText ? 'on' : ''}>
        {app.toastText}
      </div>
      <Panel />
    </>
  );
}

function Intro() {
  const app = useApp();
  return (
    <button id="intro" type="button" inert={app.started} onClick={() => app.start()}>
      <span>
        <span className="logo">
          <span>SONIC</span>
          <span>FLOW</span>
        </span>
        <span className="by">karlbyte</span>
      </span>
      <span>
        <span className="how">
          <span>
            <b>W bok</b> wysokość dźwięku
          </span>
          <span>
            <b>W górę</b> jaśniej lub głośniej
          </span>
          <span>
            <b>Kilka palców</b> akord
          </span>
          <span>
            <b>Kółka</b> modulacja
          </span>
        </span>
        <span className="go">Dotknij i zagraj</span>
      </span>
    </button>
  );
}

function Panel() {
  const app = useApp();
  const body = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
    const w = tabs.current;
    const t = w?.querySelector<HTMLElement>('[aria-selected=true]');
    if (w && t) w.scrollLeft = t.offsetLeft - w.clientWidth / 2 + t.offsetWidth / 2;
  }, [app.tab, app.view, app.open]);
  const Tab = TABS.find(([id]) => id === app.tab)![2];
  return (
    <aside id="panel" aria-label="Ustawienia" inert={!app.open}>
      <div id="head">
        <div id="tabs" role="tablist" ref={tabs}>
          {TABS.map(([id, name]) => (
            <button key={id} type="button" role="tab" aria-selected={id === app.tab} onClick={() => app.show(id)}>
              {name}
            </button>
          ))}
        </div>
        <IconButton icon="down" label="Zamknij panel" onClick={() => app.close()} />
      </div>
      <div id="body" ref={body}>
        {app.open && <Tab />}
      </div>
    </aside>
  );
}
