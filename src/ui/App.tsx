import { StageTools, ZoneEdit } from './StageTools.tsx';
import { type JSX, type PointerEvent, useEffect, useLayoutEffect, useRef } from 'react';
import { Deck, Dock, usePanelDrag } from './Dock.tsx';
import { AppContext, useApp, useFrame } from './context.ts';
import type { AppController } from './controller.ts';
import { Menu, ValueEditor } from './controls.tsx';
import { FxTab, LayersTab, ModTab, PlayTab, ShapeTab, SourceTab, Wizard } from './Creator.tsx';
import { accent, orb } from './format.ts';
import { HelpCard, Manual } from './HelpUi.tsx';
import { Icon, IconButton } from './Icon.tsx';
import { ThemesTab, VisTab } from './Look.tsx';
import { AirHandsView, HandTab } from './HandTab.tsx';
import { LooperTab } from './LooperTab.tsx';
import { Diagnostics, FeelTab, GesturesTab, MapTab, ModeTab, MotionCursors, PadCard, PadsTab } from './MotionTab.tsx';
import { NavCenter } from './NavCenter.tsx';
import { MODULES, tabDef, type TabId, tabsOf } from './nav.ts';
import { AboutTab, AvTab, SettingsTab } from './Settings.tsx';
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
  hand: HandTab,
  look: ThemesTab,
  vis: VisTab,
  studio: StudioTab,
  looper: LooperTab,
  setup: SettingsTab,
  av: AvTab,
  about: AboutTab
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
      <AirHandsView />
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

/** Odsłuch w nagłówku: brzmienie sprzed ostatniej zmiany i bieżące. */
function Listen() {
  const app = useApp();
  const { help } = app;
  const busy = !app.canHear;
  return (
    <>
      <IconButton
        icon="undo"
        label="Cofnij zmianę"
        disabled={!app.settings.canUndo}
        onClick={() => app.settings.undo()}
      />
      {app.settings.canRedo && <IconButton icon="redo" label="Ponów zmianę" onClick={() => app.settings.redo()} />}
      {app.before && (
        <button
          type="button"
          className={'was' + (help.playing === 'Przed' ? ' on' : help.loading === 'Przed' ? ' wait' : '')}
          disabled={busy}
          aria-label="Zagraj brzmienie sprzed zmiany"
          onClick={() => app.hearBefore()}
        >
          Przed
        </button>
      )}
      <IconButton icon="play" label="Zagraj bieżące brzmienie" disabled={busy} onClick={() => app.hear()} />
    </>
  );
}

/** Przesunięcie palcem w bok po treści strony przechodzi do sąsiedniej zakładki. */
function useSwipe(turn: (dir: 1 | -1) => void) {
  const from = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      const t = e.target as Element;
      const own = t.closest('input,canvas,video,audio,.sl,.macro,.line,.strip,.wave,.tl,.aim');
      from.current = own || e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY };
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const o = from.current;
      from.current = null;
      if (!o) return;
      const dx = e.clientX - o.x;
      if (Math.abs(dx) > 56 && Math.abs(dx) > 2 * Math.abs(e.clientY - o.y)) turn(dx < 0 ? 1 : -1);
    },
    onPointerCancel: () => {
      from.current = null;
    }
  };
}

function Panel() {
  const app = useApp();
  const body = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const drag = usePanelDrag();
  const { tab, full, target } = app;
  const def = tabDef(tab);
  const list = tabsOf(def.module);
  const swipe = useSwipe((dir) => {
    const next = list[list.indexOf(tab) + dir];
    if (next) app.show(next);
  });
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [tab, app.mood, app.view, app.step, app.family]);
  useEffect(() => {
    tabs.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [tab, full]);
  // funkcja wybrana w wyszukiwarce: przewiń do niej i na chwilę podświetl
  useEffect(() => {
    if (!target) return;
    const mark = [...(body.current?.querySelectorAll<HTMLElement>('[data-topic]') ?? [])].find(
      (e) => e.dataset.topic === target
    );
    const row = mark?.closest('.sl,.se,.sw,.macro,.sec,.bar,.fold,h2') ?? mark;
    app.target = null;
    if (!row) return;
    row.scrollIntoView({ block: 'center' });
    row.classList.add('found');
    setTimeout(() => row.classList.remove('found'), 1800);
  }, [target, tab]);
  const View = VIEWS[tab];
  const inSession = tab === 'studio' && app.view !== null;
  return (
    <aside id="panel" className={full ? 'full' : 'sheet'} aria-label={MODULES[def.module].name} inert={!app.open}>
      {!full && <button id="grip" type="button" aria-label="Schowaj panel" {...drag} />}
      <div id="head">
        {inSession && <IconButton icon="back" label="Wszystkie nagrania" onClick={() => app.openSession(null)} />}
        <h1>
          <button
            type="button"
            aria-label={`${MODULES[def.module].name}. Zmień moduł`}
            onClick={() => app.setNav(true)}
          >
            <span>{MODULES[def.module].name}</span>
            <Icon name="down" />
          </button>
        </h1>
        {def.listen && <Listen />}
        {def.help && <IconButton icon="help" label="Pomoc do tej strony" onClick={() => app.info(def.help!)} />}
        <IconButton
          icon={full ? 'shrink' : 'grow'}
          label={full ? 'Zmniejsz panel' : 'Powiększ panel'}
          onClick={() => app.expand(!full)}
        />
        <IconButton icon="close" label="Wróć do grania" onClick={() => app.close()} />
      </div>
      {list.length > 1 && (
        <div id="tabs" role="tablist" ref={tabs}>
          {list.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={id === tab} onClick={() => app.show(id)}>
              {tabDef(id).name}
            </button>
          ))}
        </div>
      )}
      <div id="body" ref={body} {...swipe}>
        {app.open && <View />}
      </div>
    </aside>
  );
}
