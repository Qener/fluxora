import { THEMES } from '../engine/library/index.ts';
import type { QualitySetting } from '../engine/types.ts';
import { useApp } from './context.ts';
import { Field, Head, Info, Item, Section, Switch } from './controls.tsx';
import { orb } from './format.ts';
import { FEATURES, GROUPS } from './params.ts';

// Moduł Wizualizacje: motywy i ustawienia płynu. Nie zmienia dźwięku.

const RAINBOW = 'conic-gradient(#ff5a5f,#ffd84a,#3ddc84,#28c9ff,#a06bff,#ff5a5f)';
export function EasyLook() {
  const app = useApp();
  const { lib, state: s } = app;
  return (
    <>
      <Item
        name="Automatyczny"
        text="Zmienia się razem z brzmieniem"
        dot={RAINBOW}
        on={!s.pinVis}
        onClick={() => app.settings.autoTheme()}
      >
        <Info topic="themes" name="Motyw automatyczny" />
      </Item>
      <div className="items">
        {THEMES.map((t) => {
          const on = s.pinVis && t.id === s.theme;
          return (
            <div key={t.id} className={'it' + (on ? ' sel' : '')}>
              <button type="button" aria-pressed={on} onClick={() => app.settings.setTheme(t.id)}>
                <i style={{ background: orb(lib.vis(t.id).pal) }} />
                <span>
                  <b>{t.name}</b>
                </span>
              </button>
              <Info topic={{ kind: 'theme', item: t }} name={t.name} />
            </div>
          );
        })}
      </div>
    </>
  );
}
export function ThemesTab() {
  return (
    <>
      <EasyLook />
      <Section title="Popraw wygląd" ids={['vis.size', 'vis.life', 'vis.part', 'vis.bloom']} />
    </>
  );
}
export const QUALITIES: [QualitySetting, string][] = [
  ['auto', 'Auto'],
  ['nano', 'Najlżejsza'],
  ['mini', 'Bardzo niska'],
  ['low', 'Niska'],
  ['medium', 'Średnia'],
  ['high', 'Wysoka'],
  ['ultra', 'Ultra']
];
export function VisTab() {
  const app = useApp();
  const s = app.state;
  return (
    <>
      <Section title="Płyn i światło" ids={GROUPS.visual} />
      <Head>Wyświetlanie</Head>
      <div className="grid sws">
        <Field
          id="quality"
          label={FEATURES.quality}
          value={s.quality}
          options={QUALITIES}
          onChange={(q) => app.quality(q as QualitySetting)}
        />
        <Switch id="visual" label="Obraz włączony" on={s.visual} onChange={(v) => app.settings.set('visual', v)} />
      </div>
    </>
  );
}
