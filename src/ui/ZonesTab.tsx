import { useRef, useState } from 'react';
import { CHORDS } from '../engine/chords.ts';
import { INSTRUMENTS } from '../engine/library/index.ts';
import {
  DEFAULT_V,
  type Zone,
  ZONE_FX,
  ZONE_LOOP,
  ZONE_PRESETS,
  type ZoneConfig,
  type ZoneKind,
  zoneName,
  ZONES
} from '../engine/zones.ts';
import { useApp, useFrame } from './context.ts';
import type { AppController } from './controller.ts';
import { Button, Choice, Field, Head, Info, Pick, Switch } from './controls.tsx';
import { soundGroups } from './MotionTab.tsx';

// Strefy: podział pola gry. Edytor pokazuje ten sam układ, który potem jest na ekranie.

export const nameOf = (app: AppController, z: Zone) =>
  zoneName(z, (k) => {
    const id = k.slice(2);
    return (k[0] === 'i' ? INSTRUMENTS.find((i) => i.id === id)?.name : app.lib.name(id)) ?? '';
  });
export const gridOf = (c: ZoneConfig) => ({
  gridTemplateColumns: `repeat(${c.cols}, minmax(0, 1fr))`,
  gridTemplateRows: `repeat(${c.rows}, minmax(0, 1fr))`
});
/** Linie i nazwy stref na polu gry. Strefa pod palcem świeci. */
export function ZoneLines() {
  const app = useApp();
  const box = useRef<HTMLDivElement>(null);
  const { zones } = app.core;
  const c = zones.config;
  useFrame(app, () => {
    if (!box.current) return;
    for (let i = 0; i < box.current.children.length; i++)
      box.current.children[i].classList.toggle('on', zones.active.has(i));
  });
  if (!c.on || !c.show || app.clean || app.zoneEdit) return null;
  return (
    <div id="zones" ref={box} style={gridOf(c)} aria-hidden="true">
      {c.cells.map((z, i) => (
        <i key={i} style={i < c.cols ? { paddingTop: 'calc(var(--top) + 18px + var(--t))' } : undefined}>
          {nameOf(app, z)}
        </i>
      ))}
    </div>
  );
}
const list = <T extends string>(o: Record<T, string>) => Object.entries(o) as [T, string][];
export function ZonesTab() {
  const app = useApp();
  const { zones } = app.core;
  const c = zones.config;
  const [sel, setSel] = useState(0);
  const at = Math.min(sel, c.cells.length - 1);
  const z = c.cells[at];
  const put = (v: string) => zones.cell(at, { ...z, v });
  const size = (o: Partial<ZoneConfig>) => zones.set({ ...o, on: true });
  return (
    <>
      <Switch id="zones" label="Podziel pole gry na strefy" on={c.on} onChange={(on) => zones.set({ on })} />
      <div className="chips line">
        {ZONE_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => zones.set({ ...p, cells: p.cells.map(([kind, v]) => ({ kind, v })), on: true })}
          >
            {p.name}
          </button>
        ))}
      </div>
      <div className="zonepad" style={gridOf(c)} role="group" aria-label="Układ stref">
        {c.cells.map((x, i) => (
          <button
            key={i}
            type="button"
            className={i === at ? 'sel' : ''}
            aria-pressed={i === at}
            onClick={() => setSel(i)}
          >
            {nameOf(app, x) || 'Zwykła'}
          </button>
        ))}
      </div>
      <Head topic="zones.kind">Strefa {at + 1}</Head>
      <div className="grid">
        <Field
          id="zones.kind"
          label="Co robi"
          value={z.kind}
          options={list(ZONES)}
          onChange={(k) => zones.cell(at, { kind: k as ZoneKind, v: DEFAULT_V[k as ZoneKind] })}
        />
        {z.kind === 'inst' && (
          <div className="se">
            <div className="hd">
              <label htmlFor="z-inst">Brzmienie</label>
            </div>
            <Pick id="z-inst" label="Brzmienie strefy" value={z.v} groups={soundGroups(app, false)} onPick={put} />
          </div>
        )}
        {z.kind === 'drum' && (
          <Field
            id="zones.kind"
            scope="d"
            label="Bęben"
            value={z.v}
            options={INSTRUMENTS.filter((i) => i.cat === 'Percussion').map((i) => [i.id, i.name] as const)}
            onChange={put}
          />
        )}
        {z.kind === 'range' && (
          <Field
            id="zones.kind"
            scope="r"
            label="Przesunięcie"
            value={z.v}
            options={['-2', '-1', '1', '2'].map((v) => [v, nameOf(app, { kind: 'range', v })] as const)}
            onChange={put}
          />
        )}
        {z.kind === 'chord' && (
          <Field
            id="zones.kind"
            scope="c"
            label="Akord"
            value={z.v}
            options={Object.entries(CHORDS)
              .filter(([k]) => k !== 'none')
              .map(([k, [n]]) => [k, n] as const)}
            onChange={put}
          />
        )}
        {z.kind === 'fx' && (
          <Field id="zones.kind" scope="f" label="Efekt" value={z.v} options={list(ZONE_FX)} onChange={put} />
        )}
        {z.kind === 'loop' && (
          <Field id="zones.kind" scope="l" label="Po dotknięciu" value={z.v} options={list(ZONE_LOOP)} onChange={put} />
        )}
      </div>
      <Head>Układ</Head>
      <div className="grid one">
        <div>
          <div className="hd">
            <label>Kolumny</label>
          </div>
          <Choice
            value={String(c.cols)}
            options={['1', '2', '3', '4'].map((n) => [n, n] as const)}
            onChange={(v) => size({ cols: Number(v) })}
          />
        </div>
        <div>
          <div className="hd">
            <label>Wiersze</label>
          </div>
          <Choice
            value={String(c.rows)}
            options={['1', '2', '3'].map((n) => [n, n] as const)}
            onChange={(v) => size({ rows: Number(v) })}
          />
        </div>
      </div>
      <Switch id="zones.show" label="Pokazuj granice i nazwy" on={c.show} onChange={(show) => zones.set({ show })} />
      <Switch id="zones.who" label="Działają dla palca" on={c.touch} onChange={(touch) => zones.set({ touch })} />
      <Switch id="zones.who" label="Działają dla TRIKI" on={c.motion} onChange={(motion) => zones.set({ motion })} />
      <div className="bar">
        <Button className="grow on" disabled={!c.on} onClick={() => app.close()}>
          Wypróbuj na polu gry
        </Button>
        <Info topic="zones" name="Strefy" />
      </div>
    </>
  );
}
