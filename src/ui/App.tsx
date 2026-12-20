import { StageTools, ZoneEdit } from './StageTools.tsx';
import { type JSX, useEffect, useLayoutEffect, useRef } from 'react';
import { Deck, Dock, usePanelDrag } from './Dock.tsx';
import { AppContext, useApp, useFrame } from './context.ts';
import type { AppController } from './controller.ts';
import { Button, Menu, ValueEditor } from './controls.tsx';
import { FxTab, LayersTab, ModTab, PlayTab, QuickFx, ShapeTab, SourceTab, Wizard } from './Creator.tsx';
import { accent, orb } from './format.ts';
import { HelpCard, Manual } from './HelpUi.tsx';
import { IconButton } from './Icon.tsx';
import { ThemesTab, VisTab } from './Look.tsx';
import { LooperTab } from './LooperTab.tsx';
import {
  Diagnostics,
  FeelTab,
  GesturesTab,
  MapTab,
  ModeTab,
  MotionCursors,
  PadCard,
  PadsTab,
  QuickMotion
} from './MotionTab.tsx';
import { NavCenter } from './NavCenter.tsx';
import { MODULES, tabDef, type TabId, tabsOf } from './nav.ts';
import { SettingsTab } from './Settings.tsx';
import { FavsTab, LibraryTab, OwnTab, RandomTab, RecentTab } from './Sounds.tsx';
import { StageOverlay } from './StageOverlay.tsx';
import { StudioTab } from './StudioTab.tsx';
import { fitText } from './textscale.ts';
import { TopBar } from './TopBar.tsx';
import { Tutor } from './Tutor.tsx';
import { WelcomeScreen } from './WelcomeScreen.tsx';
import { ZoneLines, ZonesTab } from './ZonesTab.tsx';

const VIEWS: Record<TabId, () => JSX.Element> = {
  library: LibraryTab,
  favs: FavsTab,
  recent: RecentTab,
  own: OwnTab,
  random: RandomTab,
  easy: Wizard,
  source: SourceTab,
  layers: LayersTab,
  shape: ShapeTab,
  mod: ModTab,
  fx: FxTab,
  play: PlayTab,
  pads: PadsTab,
  mode: ModeTab,
  feel: FeelTab,
  map: MapTab,
  gestures: GesturesTab,
  zones: ZonesTab,
  diag: Diagnostics,
  look: ThemesTab,
  vis: VisTab,
  studio: StudioTab,
  looper: LooperTab,
  setup: SettingsTab,
  qfx: QuickFx,
  qmotion: QuickMotion
};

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
    root.setProperty('--tone', accent(vis.pal));
    root.setProperty('--orb', orb(vis.pal));
    root.setProperty('--bg', vis.bg);
  }, [vis.pal.join(), vis.bg]);
  useLayoutEffect(() => {
    document.body.dataset.density = density;
    document.documentElement.style.setProperty('--ph', panel * 100 + '%');
  }, [density, panel]);
  useLayoutEffect(() => {
    const { mode, player } = app.studio;
    const c = document.body.classList;
    c.toggle('intro', !app.started);
    c.toggle('open', app.open);
    c.toggle('full', app.open && app.full);
    c.toggle('clean', app.clean);
    c.toggle('relax', app.relax);
    c.toggle('looping', app.looping);
    c.toggle('decked', mode !== 'idle' || (player.state !== 'stop' && !!player.s));
    document.body.dataset.tutor = app.tutor === null || app.tutorDone ? '' : String(app.tutor);
    document.querySelector('#stage')?.classList.toggle('flat', !visual);
  });
  const hidden = app.open && app.full;
  useEffect(() => {
    // dopiero po wjechaniu strony, żeby obraz nie zamarł w trakcie animacji
    if (!hidden) return void (app.visual.covered = false);
    const t = setTimeout(() => (app.visual.covered = true), 420);
    return () => clearTimeout(t);
  }, [hidden]);
  return (
    <>
      <StageOverlay />
      <ZoneLines />
      <StageTools />
      <ZoneEdit />
      <MotionCursors />
      {app.keys && <RemoteCursor />}
      <div id="breath" aria-hidden="true" />
      <TopBar />
      <Dock />
      {app.clean && <IconBack />}
      <Deck />
      <Panel />
      <NavCenter />
      <Tutor />
      <PadCard />
      <Manual />
      <Menu />
      <ValueEditor />
      <HelpCard />
      <div id="toast" role="status" className={app.toastText ? 'on' : ''}>
        {app.toastText}
      </div>
      <WelcomeScreen />
    </>
  );
}
/** Punkt sterowany pilotem. Znika, gdy strzałki chodzą po przyciskach, chyba że jego nuta nadal gra. */
function RemoteCursor() {
  const app = useApp();
  const ref = useRef<HTMLDivElement>(null);
  useFrame(app, () => {
    const p = app.remote.point;
    const e = ref.current;
    if (!e) return;
    e.hidden = !app.remote.playing && !p.on;
    e.style.transform = `translate(${p.x * innerWidth}px,${(1 - p.y) * innerHeight}px)`;
    e.classList.toggle('on', p.on);
  });
  return <div id="aim" ref={ref} aria-hidden="true" hidden />;
}
function IconBack() {
  const app = useApp();
  return (
    <button id="back" type="button" aria-label="Pokaż przyciski" onClick={() => app.setClean(false)}>
      <svg
        viewBox="0 0 24 24"
        width="26"
        height="26"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M20 10h-6V4M14 10l6-6M4 14h6v6M10 14l-6 6" />
      </svg>
    </button>
  );
}

/** Odsłuch: brzmienie sprzed ostatniej zmiany i bieżące, oraz podgląd po każdej zmianie. */
function Listen() {
  const app = useApp();
  const { help, settings, state } = app;
  const busy = !app.canHear;
  return (
    <div id="listen" role="group" aria-label="Odsłuch">
      <b>{app.soundName()}</b>
      <Button
        className={help.playing === 'Przed' ? 'on' : help.loading === 'Przed' ? 'wait' : ''}
        disabled={!app.before || busy}
        label="Zagraj brzmienie sprzed zmiany"
        onClick={() => app.hearBefore()}
      >
        Przed
      </Button>
      <Button disabled={busy} label="Zagraj bieżące brzmienie" onClick={() => app.hear()}>
        Teraz
      </Button>
      <IconButton
        icon={state.preview ? 'ear' : 'mute'}
        className={'del' + (state.preview ? ' lit' : '')}
        label={state.preview ? 'Wyłącz podgląd po każdej zmianie' : 'Włącz podgląd po każdej zmianie'}
        onClick={() => {
          settings.set('preview', !state.preview);
          app.toast(state.preview ? 'Każda zmiana od razu gra' : 'Zmiany są ciche');
          if (state.preview) app.hear();
          else app.audition.stop();
        }}
      />
    </div>
  );
}

function Panel() {
  const app = useApp();
  const body = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const drag = usePanelDrag();
  const { tab, full } = app;
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [tab, app.mood, app.view, app.step, app.family]);
  useEffect(() => {
    tabs.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [tab, full]);
  const def = tabDef(tab);
  const list = tabsOf(def.module);
  const View = VIEWS[tab];
  const inSession = tab === 'studio' && app.view !== null;
  return (
    <aside id="panel" className={full ? 'full' : 'sheet'} aria-label={MODULES[def.module].name} inert={!app.open}>
      {!full && <button id="grip" type="button" aria-label="Schowaj panel" {...drag} />}
      <div id="head">
        {full && (
          <IconButton
            icon="back"
            label={inSession ? 'Wszystkie nagrania' : 'Wróć do grania'}
            onClick={() => (inSession ? app.openSession(null) : app.close())}
          />
        )}
        <h1>{full ? MODULES[def.module].name : def.name}</h1>
        {def.listen && (
          <>
            <IconButton
              icon="undo"
              label="Cofnij zmianę"
              disabled={!app.settings.canUndo}
              onClick={() => app.settings.undo()}
            />
            {full && (
              <IconButton
                icon="redo"
                label="Ponów zmianę"
                disabled={!app.settings.canRedo}
                onClick={() => app.settings.redo()}
              />
            )}
          </>
        )}
        {full ? (
          <IconButton
            icon="help"
            label="Pomoc do tej strony"
            onClick={() => (def.help ? app.info(def.help) : app.help.showManual(true))}
          />
        ) : (
          <>
            <IconButton icon="grow" label="Otwórz na pełnym ekranie" onClick={() => app.expand()} />
            <IconButton icon="close" label="Schowaj panel" onClick={() => app.close()} />
          </>
        )}
      </div>
      {list.length > 1 && !def.quick && (
        <div id="tabs" role="tablist" ref={tabs}>
          {list.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={id === tab}
              onClick={() => app.show(id, full ? 'full' : 'sheet')}
            >
              {tabDef(id).name}
            </button>
          ))}
        </div>
      )}
      <div id="body" ref={body}>
        {app.open && <View />}
      </div>
      {def.listen && <Listen />}
    </aside>
  );
}
