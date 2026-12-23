import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { INSTRUMENTS, MASTERS } from '../engine/library/index.ts';
import { allGroups } from '../engine/library/moods.ts';
import { clamp } from '../engine/util.ts';
import type { HelpId } from '../help/content.ts';
import {
  type Action,
  ACTIONS,
  type Activation,
  ACTIVATIONS,
  type Axis,
  AXES,
  EASY_LOCKS,
  GESTURES,
  type HandConfig,
  type Lock,
  LOCKS,
  modeOf,
  type ModeId,
  MOTION_MODES,
  type Route,
  type SideId,
  SIDES,
  type Target,
  TARGETS
} from '../motion/config.ts';
import type { GestureId } from '../motion/detect.ts';
import type { Device, DeviceStatus } from '../motion/devices.ts';
import { euler } from '../motion/fusion.ts';
import { useApp, useFrame } from './context.ts';
import { Button, Choice, Field, Fold, Head, Info, Pick, Switch } from './controls.tsx';
import { IconButton } from './Icon.tsx';

// Panel FLUXORA Motion: urządzenia, tryb gry, kalibracja, przypisania i diagnostyka.

const STATUS: Record<DeviceStatus, string> = {
  off: 'Rozłączony',
  wait: 'Szukam, naciśnij przycisk na kontrolerze',
  connecting: 'Łączę…',
  starting: 'Uruchamiam czujnik…',
  live: 'Połączony',
  asleep: 'Uśpiony. Naciśnij przycisk na nim i wybierz Połącz'
};
const COLORS: [string, string][] = [
  ['#19d3ff', 'Cyjan'],
  ['#ff4fd8', 'Magenta'],
  ['#7affc4', 'Mięta'],
  ['#ffd84a', 'Złoty'],
  ['#ff7a45', 'Pomarańcz'],
  ['#9d7bff', 'Fiolet']
];
const list = <T extends string>(o: Record<T, string>) => Object.entries(o) as [T, string][];
const pct = (v: number) => Math.round(v * 100) + '%';

interface KnobProps {
  id: HelpId;
  label: string;
  value: number;
  min: number;
  max: number;
  show: (v: number) => string;
  onChange: (v: number) => void;
}
/** Suwak ustawienia kontrolera. Wygląda jak suwaki brzmienia, ale nie należy do parametrów syntezy. */
export function Knob({ id, label, value, min, max, show, onChange }: KnobProps) {
  const u = clamp((value - min) / (max - min));
  return (
    <div className="sl">
      <div className="hd">
        <label htmlFor={'m-' + id}>{label}</label>
        <Info topic={id} name={label} />
        <span className="val">{show(value)}</span>
      </div>
      <input
        type="range"
        id={'m-' + id}
        min={0}
        max={1000}
        value={Math.round(u * 1000)}
        aria-valuetext={show(value)}
        style={{ '--v': u * 100 + '%' } as CSSProperties}
        onChange={(e) => onChange(min + (Number(e.currentTarget.value) / 1000) * (max - min))}
      />
    </div>
  );
}

export function MotionTab() {
  const app = useApp();
  const m = app.core.motion;
  useEffect(() => {
    void m.devices.refresh();
    const t = setInterval(() => m.devices.readRssi(), 3000);
    return () => clearInterval(t);
  }, [m]);
  return (
    <>
      <Devices />
      <Fold title="Tryb gry" start>
        <PlayMode />
      </Fold>
      <Fold title="Kalibracja">
        <Calibration />
      </Fold>
      <Fold title="Przypisania">
        <Mapping />
      </Fold>
      <Fold title="Diagnostyka">
        <Diagnostics />
      </Fold>
    </>
  );
}

// --- urządzenia ---
function Devices() {
  const app = useApp();
  const { devices: d, simulated } = app.core.motion;
  const { supported, on, granted } = d.status;
  const seek = d.scanning && d.found.size === 0;
  const live = d.list.filter((x) => x.status === 'live').length;
  return (
    <>
      <div className="bar">
        <Head topic="motion">Kontrolery</Head>
        {supported && (
          <Button
            className={d.scanning ? '' : 'on'}
            onClick={() => void (d.scanning ? d.stopScan() : d.scan())}
            label={d.scanning ? 'Zatrzymaj szukanie' : 'Szukaj kontrolerów'}
          >
            {d.scanning ? 'Zatrzymaj' : 'Szukaj'}
          </Button>
        )}
      </div>
      {!supported && (
        <p>
          {app.hasBluetooth
            ? 'Ten telefon nie ma Bluetooth LE.'
            : 'Kontrolery łączą się tylko w aplikacji na Androida. Tutaj wypróbujesz tryby z symulatorem.'}
        </p>
      )}
      {supported && d.list.length > 0 && !on && <p>Bluetooth jest wyłączony. Dotknij „Szukaj”, aby go włączyć.</p>}
      {supported && d.list.length > 0 && on && !granted && (
        <p>Aplikacja nie ma zgody na Bluetooth. Dotknij „Szukaj” i wybierz „Zezwól”.</p>
      )}
      {d.error && <p role="alert">{d.error}</p>}
      {supported && !d.list.length && !d.found.size && (
        <p>
          {seek
            ? 'Szukam. Naciśnij przycisk na TRIKI, żeby go obudzić. Aplikacja Żappka nie może być z nim połączona.'
            : 'Obudź TRIKI przyciskiem i dotknij „Szukaj”. Możesz połączyć dwa naraz.'}
        </p>
      )}
      {[...d.found.values()].map((f) => (
        <div className="card-row pad" key={f.address}>
          <button type="button" onClick={() => d.add(f)}>
            <i className="new" />
            <span>
              <b>{f.name}</b>
              <small>Sygnał {f.rssi} dBm. Dotknij, aby połączyć</small>
            </span>
          </button>
        </div>
      ))}
      {d.list.map((x) => (
        <Pad key={x.address} d={x} />
      ))}
      {live === 2 && (
        <div className="bar">
          <Button className="grow" onClick={() => d.assign(d.list.find((x) => x.saved.side === 'L')!, 'R')}>
            Zamień lewy z prawym
          </Button>
        </div>
      )}
      <Switch id="motion.sim" label="Symulator kontrolerów" on={simulated} onChange={(v) => app.simulateMotion(v)} />
    </>
  );
}
function Pad({ d }: { d: Device }) {
  const app = useApp();
  const { devices: m, config } = app.core.motion;
  const [open, setOpen] = useState(false);
  const { side } = d.saved;
  const on = d.status !== 'off' && d.status !== 'asleep';
  const facts = [
    side ? SIDES.find((s) => s.id === side)!.name : 'bez strony',
    d.sim ? 'na niby' : '',
    d.battery !== null ? `bateria ${d.battery}%` : '',
    d.rssi !== null && d.status === 'live' ? `sygnał ${d.rssi} dBm` : ''
  ].filter(Boolean);
  return (
    <div className={'card-row pad' + (d.status === 'live' ? ' sel' : '')} data-status={d.status}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <i style={{ background: side ? config.hands[side].color : 'var(--dim)' }} />
        <span>
          <b>{d.name}</b>
          <small>{d.status === 'live' ? facts.join(', ') : STATUS[d.status]}</small>
        </span>
      </button>
      <Button className="mini" onClick={() => (on ? m.disconnect(d) : app.connectPad(d))}>
        {on ? 'Rozłącz' : 'Połącz'}
      </Button>
      {open && (
        <div className="more">
          <Choice
            value={side ?? ''}
            options={[...SIDES.map((s) => [s.id as string, s.name] as const), ['', 'Brak'] as const]}
            onChange={(v) => m.assign(d, (v || null) as SideId | null)}
          />
          <div className="row">
            <input
              type="text"
              id={'pad-' + d.address}
              aria-label="Nazwa kontrolera"
              placeholder={d.saved.name}
              maxLength={24}
              defaultValue={d.saved.alias}
              onBlur={(e) => m.rename(d, e.currentTarget.value)}
            />
            {!d.sim && <Button onClick={() => m.forget(d)}>Zapomnij</Button>}
          </div>
          {side && <Reset key={side} side={side} />}
        </div>
      )}
    </div>
  );
}

// --- tryb gry ---
/** Wybór strony wspólny dla wszystkich sekcji. */
function SidePick() {
  const app = useApp();
  return (
    <Choice<SideId>
      className="side"
      value={app.hand}
      options={SIDES.map((s) => [s.id, s.name + ' kontroler'] as const)}
      onChange={(v) => app.setHand(v)}
    />
  );
}
function PlayMode() {
  const app = useApp();
  const m = app.core.motion;
  const { mode } = m.config;
  const def = modeOf(mode);
  const h = m.config.hands[app.hand];
  const set = (o: Partial<HandConfig>) => m.edit(app.hand, o);
  const live = m.engine.hands.filter((x) => x.live).length;
  const own = app.lib.user;
  const kit = INSTRUMENTS.filter((i) => i.cat === 'Percussion').map((i) => [i.id, i.name] as const);
  return (
    <>
      <div className="chips modes">
        {MOTION_MODES.map((x) => (
          <button
            key={x.id}
            type="button"
            className={x.id === mode ? 'sel' : ''}
            aria-pressed={x.id === mode}
            onClick={() => m.setMode(x.id as ModeId)}
          >
            {x.name}
          </button>
        ))}
      </div>
      <p>
        {def.d}
        {def.need === 2 && live < 2 ? ' Ten tryb potrzebuje dwóch kontrolerów.' : ''}
      </p>
      <SidePick />
      {h.role === 'drums' ? (
        <div className="grid">
          {(['Przechył w lewo', 'Na wprost', 'Przechył w prawo'] as const).map((label, i) => (
            <Field
              key={label}
              id="motion.kit"
              scope={'k' + i}
              label={label}
              value={h.kit[i]}
              options={kit}
              onChange={(v) => set({ kit: h.kit.map((k, n) => (n === i ? v : k)) as HandConfig['kit'] })}
            />
          ))}
          <Knob
            id="motion.hit"
            label="Próg uderzenia"
            value={h.hit}
            min={0.4}
            max={4}
            show={(v) => v.toFixed(1).replace('.', ',') + ' g'}
            onChange={(hit) => set({ hit })}
          />
          <Knob
            id="motion.gap"
            label="Odstęp"
            value={h.gap}
            min={0.05}
            max={0.5}
            show={(v) => Math.round(v * 1000) + ' ms'}
            onChange={(gap) => set({ gap })}
          />
        </div>
      ) : (
        <div className="grid">
          {h.role !== 'fx' && (
            <div className="se">
              <div className="hd">
                <label htmlFor="m-sound">Brzmienie</label>
                <Info topic="motion.sound" name="Brzmienie" />
              </div>
              <Pick
                id="m-sound"
                label="Brzmienie kontrolera"
                value={h.sound}
                groups={[
                  { items: [['', 'Bieżące brzmienie']] },
                  { label: 'Zestawy', items: [...own, ...MASTERS].map((x) => ['s:' + x.id, x.name] as const) },
                  ...allGroups('i:')
                ]}
                onPick={(sound) => set({ sound })}
              />
            </div>
          )}
          <Field
            id="motion.act"
            label={h.role === 'fx' ? 'Kiedy steruje' : 'Kiedy gra'}
            value={h.activation}
            options={list(ACTIVATIONS).filter(([k]) => k !== 'gesture' || h.role === 'note')}
            onChange={(v) => set({ activation: v as Activation, ...(/hold|toggle/.test(v) ? { button: 'note' } : {}) })}
          />
          {h.activation === 'gesture' && (
            <Field
              id="motion.act"
              scope="g"
              label="Gest"
              value={h.trigger}
              options={list(GESTURES)}
              onChange={(v) => set({ trigger: v as GestureId })}
            />
          )}
        </div>
      )}
      <div className="grid">
        {h.role !== 'fx' && (
          <>
            <Knob
              id="motion.vol"
              label="Głośność"
              value={h.vol}
              min={0}
              max={1}
              show={pct}
              onChange={(vol) => set({ vol })}
            />
            <Knob
              id="motion.pan"
              label="Panorama"
              value={h.pan}
              min={-1}
              max={1}
              show={(v) => (Math.abs(v) < 0.02 ? 'środek' : pct(Math.abs(v)) + (v < 0 ? ' L' : ' P'))}
              onChange={(pan) => set({ pan })}
            />
          </>
        )}
        <Field
          id="motion.color"
          label="Kolor"
          value={h.color}
          options={COLORS.map(([k, n]) => [k, n, k] as const)}
          onChange={(color) => set({ color })}
        />
      </div>
      {h.role !== 'drums' && (
        <Switch
          id="motion.always"
          label="Zawsze włączone"
          on={m.engine.isAlways(app.hand)}
          onChange={(v) => {
            if (m.engine.hand(app.hand).live) m.engine.setAlways(app.hand, v);
            else app.toast('Najpierw połącz kontroler');
          }}
        />
      )}
      <Locks />
      <Profiles />
    </>
  );
}
/** Blokady ruchów: im mniej ruchów działa, tym łatwiej zapanować nad dźwiękiem. */
function Locks() {
  const app = useApp();
  const m = app.core.motion;
  const { locks } = m.config.hands[app.hand];
  const set = (k: readonly Lock[]) => m.edit(app.hand, { locks: k });
  const easy = EASY_LOCKS.length === locks.length && EASY_LOCKS.every((k) => locks.includes(k));
  return (
    <>
      <div className="bar">
        <Head topic="motion.lock">Zablokuj ruchy</Head>
        <Button className={easy ? 'on' : ''} pressed={easy} onClick={() => set(easy ? [] : EASY_LOCKS)}>
          Samo przechylanie
        </Button>
      </div>
      <div className="chips">
        {list(LOCKS).map(([k, n]) => (
          <button
            key={k}
            type="button"
            className={locks.includes(k) ? 'sel' : ''}
            aria-pressed={locks.includes(k)}
            onClick={() => set(locks.includes(k) ? locks.filter((x) => x !== k) : [...locks, k])}
          >
            {n}
          </button>
        ))}
      </div>
    </>
  );
}
/** Ustawienia fabryczne jednego kontrolera. Po użyciu ten sam przycisk cofa zmianę. */
function Reset({ side }: { side: SideId }) {
  const app = useApp();
  const undo = useRef<(() => void) | null>(null);
  const [done, setDone] = useState(false);
  const name = side === 'L' ? 'lewego' : 'prawego';
  return (
    <div className="bar">
      <Button
        className="grow"
        onClick={() => {
          if (done) undo.current?.();
          else undo.current = app.core.motion.resetHand(side);
          app.toast(done ? 'Cofnięto' : `Przywrócono domyślne ustawienia ${name} kontrolera`);
          setDone(!done);
        }}
      >
        {done ? 'Cofnij przywrócenie' : `Przywróć domyślne dla ${name}`}
      </Button>
      <Info topic="motion.reset" name="Ustawienia domyślne" />
    </div>
  );
}
function Profiles() {
  const app = useApp();
  const m = app.core.motion;
  const [name, setName] = useState('');
  return (
    <>
      <Head topic="motion.profile">Moje profile</Head>
      {m.profiles.map((p) => (
        <div key={p.id} className={'card-row' + (p.id === m.profile ? ' sel' : '')}>
          <button type="button" aria-pressed={p.id === m.profile} onClick={() => m.loadProfile(p.id)}>
            <span>
              <b>{p.name}</b>
              <small>{modeOf(p.mode).name}</small>
            </span>
          </button>
          <IconButton icon="close" label={'Usuń profil ' + p.name} onClick={() => m.removeProfile(p.id)} />
        </div>
      ))}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          m.saveProfile(name || modeOf(m.config.mode).name);
          setName('');
          app.toast('Profil zapisany');
        }}
      >
        <input
          type="text"
          id="m-profile"
          maxLength={28}
          placeholder={modeOf(m.config.mode).name}
          aria-label="Nazwa profilu"
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <button type="submit" className="btn">
          Zapisz
        </button>
        <Button
          onClick={() => {
            m.reset();
            app.toast('Przywrócono ustawienia trybu');
          }}
        >
          Przywróć
        </Button>
      </form>
    </>
  );
}

// --- kalibracja ---
function Calibration() {
  const app = useApp();
  const m = app.core.motion;
  const c = m.config.hands[app.hand];
  const set = (o: Partial<HandConfig>) => m.edit(app.hand, o);
  const view = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDListElement>(null);
  useFrame(app, () => {
    const box = view.current;
    const dl = text.current;
    if (!box || !dl) return;
    m.engine.hands.forEach((h, i) => {
      const dot = box.children[i + 1] as HTMLElement;
      dot.hidden = !h.live;
      dot.style.left = h.x * 100 + '%';
      dot.style.top = (1 - h.y) * 100 + '%';
      dot.style.background = m.config.hands[h.side].color;
      dot.classList.toggle('on', h.active);
    });
    const h = m.engine.hand(app.hand);
    const e = euler(h.orient.relative);
    const deg = (v: number) => (h.live ? Math.round(v) + '°' : '-');
    const v = [deg(e.pitch), deg(e.roll), deg(e.yaw), deg(h.orient.pose.twist)];
    dl.querySelectorAll('dd').forEach((x, i) => {
      if (x.textContent !== v[i]) x.textContent = v[i];
    });
  });
  const h = m.engine.hand(app.hand);
  const deg = (v: number) => Math.round(v) + '°';
  return (
    <>
      <SidePick />
      <div className="aim">
        <div className="field" ref={view} role="img" aria-label="Położenie punktów na ekranie">
          <s />
          {SIDES.map((s) => (
            <i key={s.id} />
          ))}
        </div>
        <dl className="facts" ref={text}>
          <dt>Pitch</dt>
          <dd>-</dd>
          <dt>Roll</dt>
          <dd>-</dd>
          <dt>Yaw</dt>
          <dd>-</dd>
          <dt>Obrót</dt>
          <dd>-</dd>
        </dl>
      </div>
      <div className="row wrap">
        <Button className="on" disabled={!h.live} onClick={() => app.centerPad()}>
          Środek
        </Button>
        <Button disabled={!h.live} className={app.teaching ? 'hot' : ''} onClick={() => app.teachRight()}>
          {app.teaching ? 'Przechyl…' : 'Wskaż prawo'}
        </Button>
        <Button disabled={!h.live} onClick={() => app.stillPad()}>
          Spoczynek
        </Button>
        <Info topic="motion.center" name="Kalibracja" />
      </div>
      <div className="grid">
        <Knob
          id="motion.sens"
          label="Czułość"
          value={c.sens}
          min={0.3}
          max={3}
          show={(v) => '×' + v.toFixed(1).replace('.', ',')}
          onChange={(sens) => set({ sens })}
        />
        <Knob
          id="motion.smooth"
          label="Wygładzanie"
          value={c.smooth}
          min={0}
          max={1}
          show={pct}
          onChange={(smooth) => set({ smooth })}
        />
        <Knob
          id="motion.dead"
          label="Martwa strefa"
          value={c.dead}
          min={0}
          max={0.3}
          show={pct}
          onChange={(dead) => set({ dead })}
        />
        <Knob
          id="motion.range"
          label="Kąt do brzegu"
          value={c.range}
          min={15}
          max={80}
          show={deg}
          onChange={(range) => set({ range })}
        />
        <Knob
          id="motion.reach"
          label="Zasięg ekranu"
          value={c.reach}
          min={0.2}
          max={1}
          show={pct}
          onChange={(reach) => set({ reach })}
        />
      </div>
      <div className="grid sws">
        <Switch id="motion.axes" label="Odwróć boki" on={c.invX} onChange={(invX) => set({ invX })} />
        <Switch id="motion.axes" label="Odwróć przód" on={c.invY} onChange={(invY) => set({ invY })} />
        <Switch id="motion.axes" label="Zamień osie" on={c.swap} onChange={(swap) => set({ swap })} />
      </div>
      <Reset key={app.hand} side={app.hand} />
    </>
  );
}

// --- przypisania ---
function Mapping() {
  const app = useApp();
  const m = app.core.motion;
  const c = m.config.hands[app.hand];
  const set = (o: Partial<HandConfig>) => m.edit(app.hand, o);
  const route = (i: number, o: Partial<Route> | null) =>
    set({ routes: o ? c.routes.map((r, n) => (n === i ? { ...r, ...o } : r)) : c.routes.filter((_, n) => n !== i) });
  // rola decyduje, co ma sens: kontroler efektów nie gra nuty, więc nie ma czego przestrajać
  const global = (k: string) => k.startsWith('fx.') || k === 'vis.size';
  const targets = list(TARGETS).filter(([k]) => c.role !== 'fx' || global(k));
  const other = app.hand === 'L' ? 'P' : 'L';
  return (
    <>
      <SidePick />
      <Head topic="motion.map">Ruch</Head>
      {c.routes.map((r, i) => (
        <div className="route" key={i}>
          <Pick
            id={'r-s' + i}
            label="Źródło"
            value={r.src + '.' + r.from}
            groups={[
              { label: 'Ten kontroler', items: list(AXES).map(([k, n]) => [k + '.self', n] as const) },
              {
                label: 'Drugi kontroler',
                items: list(AXES).map(([k, n]) => [k + '.other', `${other}: ${n}`] as const)
              }
            ]}
            onPick={(v) => {
              const [src, from] = v.split('.') as [Axis, Route['from']];
              route(i, { src, from });
            }}
          />
          <Pick
            id={'r-d' + i}
            label="Cel"
            value={r.dst}
            groups={[{ items: targets }]}
            onPick={(v) => route(i, { dst: v as Target })}
          />
          <IconButton icon="close" label={'Usuń przypisanie ' + TARGETS[r.dst]} onClick={() => route(i, null)} />
          <input
            type="range"
            aria-label={'Siła: ' + TARGETS[r.dst]}
            min={-100}
            max={100}
            value={Math.round(r.amt * 100)}
            style={{ '--v': (r.amt + 1) * 50 + '%' } as CSSProperties}
            onChange={(e) => route(i, { amt: Number(e.currentTarget.value) / 100 })}
          />
          <output>{Math.round(r.amt * 100)}%</output>
        </div>
      ))}
      {c.routes.length < 8 && (
        <Button
          className="wide"
          onClick={() =>
            set({
              routes: [
                ...c.routes,
                { src: 'twist', from: 'self', dst: c.role === 'fx' ? 'fx.chorus' : 'vib', amt: 0.5 }
              ]
            })
          }
        >
          Dodaj przypisanie
        </Button>
      )}
      <Head topic="motion.button">Przycisk i gesty</Head>
      <div className="grid">
        <Field
          id="motion.button"
          label="Przycisk"
          value={c.button}
          options={[['note', c.role === 'fx' ? 'Włącza sterowanie' : 'Gra dźwięk'], ...list(ACTIONS)]}
          onChange={(v) => set({ button: v as Action | 'note' })}
        />
        {list(GESTURES).map(([k, n]) => (
          <Field
            key={k}
            id="motion.gesture"
            scope={k}
            label={n}
            value={c.gestures[k]}
            options={list(ACTIONS)}
            onChange={(v) => set({ gestures: { ...c.gestures, [k]: v as Action } })}
          />
        ))}
      </div>
    </>
  );
}

// --- diagnostyka ---
function Diagnostics() {
  const app = useApp();
  const m = app.core.motion;
  const d = m.devices.bySide(app.hand);
  const dl = useRef<HTMLDListElement>(null);
  const at = useRef(0);
  useFrame(app, () => {
    const now = performance.now();
    if (!dl.current || now - at.current < 200) return;
    at.current = now;
    const x = m.devices.bySide(app.hand);
    const h = m.engine.hand(app.hand);
    const s = x?.last;
    const n = (v: number, k = 2) => v.toFixed(k).replace('.', ',');
    const rate = x?.stats.rate;
    const rows = !x
      ? []
      : [
          s ? `${n(s.gx, 0)} / ${n(s.gy, 0)} / ${n(s.gz, 0)} °/s` : '-',
          s ? `${n(s.ax)} / ${n(s.ay)} / ${n(s.az)} g` : '-',
          rate?.hz ? `${Math.round(rate.hz)} Hz (ustawione ${m.devices.rate})` : '-',
          rate?.packets ? `${Math.round(rate.packets)} na sekundę` : '-',
          `${x.parser.dropped} bajtów, ${x.parser.resyncs} utrat synchronizacji`,
          `${x.stats.gaps}, najdłuższa ${Math.round(x.stats.worstGap)} ms, rozłączeń ${x.drops}`,
          x.sim ? 'symulator' : `${Math.round(x.stats.delay)} ms`,
          h.orient.settling
            ? 'mierzę spoczynek'
            : (h.orient.measured ? '' : 'nie zmierzony, ') + h.orient.bias.map((v) => n(v, 1)).join(' / ') + ' °/s',
          h.button ? 'wciśnięty' : 'puszczony',
          performance.now() / 1000 - h.lastGestureAt < 3 ? h.lastGesture : '-'
        ];
    dl.current.querySelectorAll('dd').forEach((e, i) => {
      if (rows[i] !== undefined && e.textContent !== rows[i]) e.textContent = rows[i];
    });
  });
  const rates = d?.driver.rates ?? [];
  const logging = m.devices.log?.device === d && !!d;
  return (
    <>
      <SidePick />
      {!d && <p>Z tej strony nie ma kontrolera.</p>}
      {d && (
        <>
          <dl className="facts diag" ref={dl}>
            {[
              'Żyroskop',
              'Akcelerometr',
              'Próbki',
              'Powiadomienia',
              'Błędy ramek',
              'Przerwy',
              'Radio → aplikacja',
              'Offset żyroskopu',
              'Przycisk',
              'Ostatni gest'
            ].map((x) => (
              <div key={x}>
                <dt>{x}</dt>
                <dd>-</dd>
              </div>
            ))}
            {d.mtu !== null && (
              <div>
                <dt>Pakiet (MTU)</dt>
                <dd className="fix">{d.mtu} B</dd>
              </div>
            )}
          </dl>
          <Field
            id="motion.rate"
            label="Częstotliwość czujnika"
            value={String(m.devices.rate)}
            options={rates.map((r) => [String(r.hz), r.hz + ' Hz' + (r.verified ? '' : ', niesprawdzone')] as const)}
            onChange={(v) => void m.devices.setRate(Number(v))}
          />
          <div className="row wrap">
            {d.driver.led && !d.sim && (
              <Button
                pressed={!!d.led}
                className={d.led ? 'on' : ''}
                disabled={d.status !== 'live'}
                onClick={() => void m.devices.setLed(d, !d.led).catch(() => app.toast('Dioda nie odpowiada'))}
              >
                Dioda
              </Button>
            )}
            <Button className={logging ? 'hot' : ''} disabled={d.status !== 'live'} onClick={() => app.logMotion(d)}>
              {logging ? 'Zakończ i zapisz' : 'Nagraj dane czujnika'}
            </Button>
            <label className="btn">
              Odtwórz zapis
              <input
                type="file"
                className="sr"
                accept=".jsonl,.txt,application/json"
                onChange={(e) => {
                  const f = e.currentTarget.files?.[0];
                  e.currentTarget.value = '';
                  if (f) void app.replayMotion(f);
                }}
              />
            </label>
            <Info topic="motion.log" name="Dane czujnika" />
          </div>
        </>
      )}
    </>
  );
}

/** Punkty kontrolerów na ekranie gry, widoczne także wtedy, gdy nic nie gra. */
export function MotionCursors() {
  const app = useApp();
  const box = useRef<HTMLDivElement>(null);
  const { engine } = app.core.motion;
  useFrame(app, () => {
    if (!box.current) return;
    engine.hands.forEach((h, i) => {
      const e = box.current!.children[i] as HTMLElement;
      const c = engine.config.hands[h.side];
      const on = h.live && c.role !== 'fx' && !h.orient.settling;
      if (e.hidden === on) e.hidden = !on;
      if (!on) return;
      e.style.transform = `translate(${h.x * innerWidth}px,${(1 - h.y) * innerHeight}px)`;
      if (e.dataset.c !== c.color) e.style.setProperty('--c', (e.dataset.c = c.color));
      e.classList.toggle('on', !!h.note || h.extra.size > 0);
      e.classList.toggle('keep', h.always);
    });
  });
  return (
    <div id="pads" ref={box} aria-hidden="true">
      {SIDES.map((s) => (
        <i key={s.id} hidden />
      ))}
    </div>
  );
}
/** Mała ikona w dolnym pasku: wejście do panelu i stan obu kontrolerów. */
export function MotionKey() {
  const app = useApp();
  const m = app.core.motion;
  const busy = m.devices.list.some((d) => d.status === 'connecting' || d.status === 'starting' || d.status === 'wait');
  return (
    <button
      type="button"
      id="motion"
      className={(app.open && app.tab === 'motion' ? 'sel' : '') + (busy ? ' busy' : '')}
      aria-label={'Kontrolery ruchu, połączone: ' + m.engine.hands.filter((h) => h.live).length}
      onClick={() => (app.open && app.tab === 'motion' ? app.close() : app.show('motion'))}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 7l10 10-5 4.5V2.5L17 7 7 17" />
      </svg>
      {m.engine.hands.map((h) => (
        <i key={h.side} style={h.live ? { background: m.config.hands[h.side].color } : undefined} />
      ))}
    </button>
  );
}
