import { type JSX, useEffect, useLayoutEffect, useRef } from 'react';
import { AppContext, useApp } from './context.ts';
import { type AppController, HOME, type TabId } from './controller.ts';
import { Deck, Dock, usePanelDrag } from './Dock.tsx';
import { accent, orb } from './format.ts';
import { Icon, IconButton } from './Icon.tsx';
import { Menu, ValueEditor } from './controls.tsx';
import { HelpCard, Manual } from './HelpUi.tsx';
import { LayersTab } from './LayersTab.tsx';
import { FxTab, LooperTab, PlayTab, RandomTab, SetupTab, SoundTab, VisTab } from './SoundTabs.tsx';
import { StageOverlay } from './StageOverlay.tsx';
import { EasyLook, EasyMore, EasySounds, Wizard } from './Simple.tsx';
import { AirHandsView, HandTab } from './HandTab.tsx';
import { MotionCursors, MotionTab } from './MotionTab.tsx';
import { StudioTab } from './StudioTab.tsx';
import { Tutor } from './Tutor.tsx';
import { WelcomeScreen } from './WelcomeScreen.tsx';
import { fitText } from './textscale.ts';

interface Page {
  id: TabId;
  name: string;
  /** Pasek „Przed / Teraz” i podgląd. */
  listen: boolean;
  /** Pierwsza zakładka jest zawsze, pozostałe tylko w trybie zaawansowanym. */
  tabs: [TabId, string, () => JSX.Element][];
}
const PAGES: Page[] = [
  {
    id: 'library',
    name: 'Brzmienia',
    listen: true,
    tabs: [
      ['library', 'Wybierz', EasySounds],
      ['random', 'Losuj', RandomTab]
    ]
  },
  {
    id: 'easy',
    name: 'Stwórz',
    listen: true,
    tabs: [
      ['easy', 'Kreator', Wizard],
      ['layers', 'Warstwy', LayersTab],
      ['sound', 'Synteza', SoundTab],
      ['fx', 'Efekty', FxTab],
      ['play', 'Gra', PlayTab]
    ]
  },
  {
    id: 'look',
    name: 'Obraz',
    listen: true,
    tabs: [
      ['look', 'Motywy', EasyLook],
      ['vis', 'Szczegóły', VisTab]
    ]
  },
  {
    id: 'more',
    name: 'Więcej',
    listen: false,
    tabs: [
      ['more', 'Menu', EasyMore],
      ['studio', 'Nagrania', StudioTab],
      ['looper', 'Looper', LooperTab],
      ['motion', 'Motion', MotionTab],
      ['hand', 'Dłoń', HandTab],
      ['setup', 'System', SetupTab]
    ]
  }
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
  const { vis, visual, density, panel } = app.state;
  useLayoutEffect(() => {
    fitText();
    addEventListener('resize', fitText);
    return () => removeEventListener('resize', fitText);
  }, []);
  useLayoutEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--a', accent(vis.pal));
    root.setProperty('--orb', orb(vis.pal));
    root.setProperty('--bg', vis.bg);
  }, [vis.pal.join(), vis.bg]);
  useLayoutEffect(() => {
    document.body.dataset.density = density;
    document.documentElement.style.setProperty('--ph', panel * 100 + '%');
  }, [density, panel]);
  useLayoutEffect(() => {
    const c = document.body.classList;
    c.toggle('intro', !app.started);
    c.toggle('open', app.open);
    c.toggle('clean', app.clean);
    c.toggle('relax', app.relax);
    c.toggle('looping', app.looping);
    c.toggle('simple', app.state.ui === 'simple');
    document.body.dataset.tutor = app.tutor === null || app.tutorDone ? '' : String(app.tutor);
    document.querySelector('#stage')?.classList.toggle('flat', !visual);
  });
  return (
    <>
      <StageOverlay />
      <MotionCursors />
      <AirHandsView />
      <div id="breath" aria-hidden="true" />
      <Dock />
      {app.clean && <button id="back" type="button" aria-label="Pokaż interfejs" onClick={() => app.setClean(false)} />}
      <Deck />
      <div id="toast" role="status" className={app.toastText ? 'on' : ''}>
        {app.toastText}
      </div>
      <Panel />
      <Tutor />
      <Manual />
      <Menu />
      <ValueEditor />
      <HelpCard />
      <WelcomeScreen />
    </>
  );
}

/** Cofanie, porównanie „Przed / Teraz” i wyłącznik podglądu. Mieści się w jednym rzędzie z nazwą brzmienia. */
function Listen() {
  const app = useApp();
  const { help, settings, state } = app;
  const busy = !app.canHear;
  return (
    <>
      <span className="duo">
        <button
          type="button"
          className={help.playing === 'Przed' ? 'on' : help.loading === 'Przed' ? 'wait' : ''}
          disabled={!app.before || busy}
          aria-label="Zagraj brzmienie sprzed zmiany"
          onClick={() => app.hearBefore()}
        >
          Przed
        </button>
        <button type="button" disabled={busy} aria-label="Zagraj bieżące brzmienie" onClick={() => app.hear()}>
          Teraz
        </button>
      </span>
      <button
        type="button"
        className={'del' + (state.preview ? ' lit' : '')}
        role="switch"
        aria-checked={state.preview}
        aria-label="Podgląd po każdej zmianie"
        onClick={() => {
          settings.set('preview', !state.preview);
          app.toast(state.preview ? 'Każda zmiana od razu gra' : 'Zmiany są ciche');
          if (state.preview) app.hear();
          else app.audition.stop();
        }}
      >
        <Icon name={state.preview ? 'ear' : 'mute'} />
      </button>
    </>
  );
}

function Panel() {
  const app = useApp();
  const body = useRef<HTMLDivElement>(null);
  const drag = usePanelDrag();
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [app.tab, app.mood, app.view, app.step, app.family]);
  const page = PAGES.find((p) => p.id === HOME[app.tab])!;
  const pro = app.state.ui === 'pro';
  const [, name, Tab] = page.tabs.find(([id]) => id === app.tab) ?? page.tabs[0];
  const sub = !pro && app.tab !== page.id;
  return (
    <aside id="panel" aria-label="Menu" inert={!app.open}>
      <div id="head" {...drag}>
        {page.listen && (
          <>
            <IconButton
              icon="undo"
              label="Cofnij zmianę"
              disabled={!app.settings.canUndo}
              onClick={() => app.settings.undo()}
            />
            <IconButton
              icon="redo"
              label="Ponów zmianę"
              disabled={!app.settings.canRedo}
              onClick={() => app.settings.redo()}
            />
          </>
        )}
        {sub && <IconButton icon="back" label="Wróć" onClick={() => app.show(page.id)} />}
        <h1 className={page.listen ? 'sr' : ''}>{sub ? name : page.name}</h1>
        <small>{page.listen ? app.soundName() : ''}</small>
        {page.listen && <Listen />}
        <IconButton icon="help" label="Pomoc" onClick={() => app.help.showManual(true)} />
      </div>
      {pro && (
        <div id="tabs" role="tablist">
          {page.tabs.map(([id, n]) => (
            <button key={id} type="button" role="tab" aria-selected={id === app.tab} onClick={() => app.show(id)}>
              {n}
            </button>
          ))}
        </div>
      )}
      <div id="body" ref={body}>
        {app.open && <Tab />}
      </div>
    </aside>
  );
}
