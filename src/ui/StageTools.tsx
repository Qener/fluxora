import { DEFAULT_V, ZONE_FX, ZONE_LOOP, ZONES, type ZoneKind } from '../engine/zones.ts';
import { CHORDS } from '../engine/chords.ts';
import { INSTRUMENTS } from '../engine/library/index.ts';
import type { TouchMode } from '../engine/types.ts';
import { useApp } from './context.ts';
import { TOUCH } from './controller.ts';
import type { PickGroup } from './controls.tsx';
import { Icon } from './Icon.tsx';
import { soundGroups } from './MotionTab.tsx';
import { gridOf, nameOf } from './ZonesTab.tsx';

// Małe przezroczyste przyciski na polu gry: oktawy, zakres skali, sposób gry palcem i układanie stref.

const ORDER: TouchMode[] = ['glide', 'notes', 'latch'];
/** Ikony sposobów gry: ślizg, kolejne nuty, nuta z kropką trzymania. */
function TouchIcon({ m }: { m: TouchMode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {m === 'glide' && <path d="M3 15c4-8 6 4 9-2s5-6 9-1" />}
      {m === 'notes' && <path d="M4 17v-4h4v-4h4v-4h4M16 5h4" />}
      {m === 'latch' && (
        <>
          <circle cx="12" cy="12" r="3.5" fill="currentColor" />
          <circle cx="12" cy="12" r="8" />
        </>
      )}
    </svg>
  );
}
export function StageTools() {
  const app = useApp();
  const s = app.state;
  if (!app.started || !s.tools || app.clean || app.zoneEdit || (app.open && app.full)) return null;
  const { oct, octs } = s.tonal;
  const next = ORDER[(ORDER.indexOf(s.touch) + 1) % ORDER.length];
  return (
    <div id="tools">
      <button
        type="button"
        className="tl side l"
        aria-label={`Oktawa niżej, teraz ${oct}`}
        disabled={oct <= 1}
        onClick={() => app.shift(-1)}
      >
        <Icon name="back" />
        <small>{oct}</small>
      </button>
      <button
        type="button"
        className="tl side r"
        aria-label={`Oktawa wyżej, teraz ${oct}`}
        disabled={oct >= 5}
        onClick={() => app.shift(1)}
      >
        <Icon name="back" />
        <small>{oct}</small>
      </button>
      <div className="tls" role="toolbar" aria-label="Narzędzia pola gry">
        <button
          type="button"
          className="tl"
          aria-label={`Palec: ${TOUCH[s.touch][0]}. Zmień na: ${TOUCH[next][0]}`}
          title={TOUCH[s.touch][0]}
          onClick={() => app.setTouch(next)}
        >
          <TouchIcon m={s.touch} />
        </button>
        <span className="tlz">
          <button
            type="button"
            className="tl"
            aria-label="Mniej oktaw na ekranie"
            disabled={octs <= 1}
            onClick={() => app.zoom(-1)}
          >
            −
          </button>
          <b aria-label={`Oktaw na ekranie: ${octs}`}>
            {octs}
            <small> okt.</small>
          </b>
          <button
            type="button"
            className="tl"
            aria-label="Więcej oktaw na ekranie"
            disabled={octs >= 5}
            onClick={() => app.zoom(1)}
          >
            +
          </button>
        </span>
        <button
          type="button"
          className={'tl' + (app.core.zones.config.on ? ' on' : '')}
          aria-label="Ułóż strefy na polu gry"
          onClick={() => app.editZones(true)}
        >
          <Icon name="zones" />
        </button>
      </div>
    </div>
  );
}
const list = (o: Record<string, string>, kind: ZoneKind) =>
  Object.entries(o).map(([k, n]) => [kind + '|' + k, n] as const);
/** Wszystko, co może robić strefa, w jednej liście z działami. */
function zoneGroups(app: ReturnType<typeof useApp>): PickGroup[] {
  return [
    { items: [['none|', ZONES.none]] },
    {
      label: 'Oktawa',
      items: ['-2', '-1', '1', '2'].map((v) => ['range|' + v, nameOf(app, { kind: 'range', v })] as const)
    },
    {
      label: 'Akord',
      items: Object.entries(CHORDS)
        .filter(([k]) => k !== 'none')
        .map(([k, [n]]) => ['chord|' + k, n] as const)
    },
    {
      label: 'Perkusja',
      items: INSTRUMENTS.filter((i) => i.cat === 'Percussion').map((i) => ['drum|' + i.id, i.name] as const)
    },
    { label: 'Efekt', items: list(ZONE_FX, 'fx') },
    { label: 'Looper', items: list(ZONE_LOOP, 'loop') },
    ...(soundGroups(app, false) as PickGroup[]).map((g) => ({
      label: 'Instrument: ' + (g.label ?? ''),
      items: g.items.map(([v, n]) => ['inst|' + v, n] as const)
    }))
  ];
}
/** Układanie stref wprost na polu gry: dotknij strefę i wybierz, co ma robić. */
export function ZoneEdit() {
  const app = useApp();
  if (!app.zoneEdit) return null;
  const z = app.core.zones;
  const c = z.config;
  const size = (k: 'cols' | 'rows', d: number) => {
    const v = c[k] + d;
    if (v >= 1 && v <= (k === 'cols' ? 4 : 3)) z.set({ [k]: v, on: true });
  };
  const pick = (i: number) => {
    const cur = c.cells[i];
    app.openMenu({
      label: `Strefa ${i + 1}`,
      value: cur.kind + '|' + (cur.kind === 'none' ? '' : cur.v),
      groups: zoneGroups(app),
      onPick: (v) => {
        const [kind, val] = v.split('|') as [ZoneKind, string];
        z.cell(i, { kind, v: val || DEFAULT_V[kind] });
      }
    });
  };
  return (
    <div id="zoneedit">
      <div className="zgrid" style={gridOf(c)}>
        {c.cells.map((x, i) => (
          <button key={i} type="button" onClick={() => pick(i)}>
            <span>{nameOf(app, x) || 'Zwykła'}</span>
          </button>
        ))}
      </div>
      <div className="zbar">
        <span className="tlz">
          <button type="button" className="tl" aria-label="Mniej kolumn" onClick={() => size('cols', -1)}>
            −
          </button>
          <b>{c.cols} kol.</b>
          <button type="button" className="tl" aria-label="Więcej kolumn" onClick={() => size('cols', 1)}>
            +
          </button>
        </span>
        <span className="tlz">
          <button type="button" className="tl" aria-label="Mniej wierszy" onClick={() => size('rows', -1)}>
            −
          </button>
          <b>{c.rows} rz.</b>
          <button type="button" className="tl" aria-label="Więcej wierszy" onClick={() => size('rows', 1)}>
            +
          </button>
        </span>
        <button
          type="button"
          className="btn"
          onClick={() => {
            z.set({ on: false });
            app.editZones(false);
          }}
        >
          Wyłącz
        </button>
        <button type="button" className="btn on" onClick={() => app.editZones(false)}>
          Gotowe
        </button>
      </div>
    </div>
  );
}
