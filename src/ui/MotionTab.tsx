import { type CSSProperties, Fragment, useEffect, useRef, useState } from 'react';
import { CHORDS } from '../engine/chords.ts';
import { SCALES } from '../engine/mapping.ts';
import { INSTRUMENTS, MASTERS } from '../engine/library/index.ts';
import { allGroups } from '../engine/library/moods.ts';
import { clamp, ROOTS } from '../engine/util.ts';
import { CAL_STEPS, type Calibrator, type CalStep } from '../motion/calibrate.ts';
import { FEELS } from '../motion/feel.ts';
import { MAX_GESTURES, MAX_SAMPLES, MIN_SAMPLES, type Trace, WHEN, type When } from '../motion/lab.ts';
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
  type Quant,
  QUANTS,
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
import type { AppController } from './controller.ts';
import { Button, Choice, Field, Fold, Head, Info, Item, Pick, Switch } from './controls.tsx';
import { Icon, IconButton } from './Icon.tsx';

// Moduł Motion: kontrolery, tryb gry, ruch, przypisania, własne gesty i diagnostyka. Każda strona to zakładka.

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
function Knob({ id, label, value, min, max, show, onChange }: KnobProps) {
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

/** Odświeża zgody i siłę sygnału, dopóki strona jest otwarta. */
function useRadio() {
  const m = useApp().core.motion;
  useEffect(() => {
    void m.devices.refresh();
    const t = setInterval(() => m.devices.readRssi(), 3000);
    return () => clearInterval(t);
  }, [m]);
}

// --- kontrolery ---
const soundName = (app: AppController, key: string) => {
  if (!key) return app.soundName();
  const id = key.slice(2);
  return (key[0] === 'i' ? INSTRUMENTS.find((i) => i.id === id)?.name : app.lib.name(id)) ?? app.soundName();
};
/** Kontroler jednej ręki: kto to jest, co gra i dwa najważniejsze przyciski. */
function Unit({ side }: { side: SideId }) {
  const app = useApp();
  const { devices: m, config, engine } = app.core.motion;
  const d = m.bySide(side);
  const c = config.hands[side];
  const live = d?.status === 'live';
  const busy = !!d && !live && d.status !== 'off' && d.status !== 'asleep';
  const sound = c.role === 'fx' ? 'steruje efektami' : c.role === 'drums' ? 'bębny' : soundName(app, c.sound);
  const facts = [sound, d?.battery != null ? `bateria ${d.battery}%` : '', engine.isAlways(side) ? 'zawsze gra' : ''];
  return (
    <section className={'unit' + (live ? ' live' : '')} style={{ '--c': c.color } as CSSProperties} data-side={side}>
      <header>
        <i>{side === 'L' ? 'L' : 'P'}</i>
        <span>
          <b>{d?.name ?? SIDES.find((x) => x.id === side)!.name + ' kontroler'}</b>
          <small>{live ? facts.filter(Boolean).join(', ') : d ? STATUS[d.status] : 'Nie przypisano'}</small>
        </span>
        <span className="acts">
          {live ? (
            <>
              <IconButton
                icon="target"
                className="del tact"
                label={'Środek: ' + (d?.name ?? '')}
                onClick={() => app.centerPad(side)}
              />
              <Button className="tact" onClick={() => app.calibrate(side)}>
                Kalibruj
              </Button>
            </>
          ) : d ? (
            <Button
              className={'tact' + (busy ? ' wait' : ' on')}
              onClick={() => (busy ? m.disconnect(d) : app.connectPad(d))}
            >
              {busy ? 'Przerwij' : 'Połącz'}
            </Button>
          ) : (
            m.status.supported && (
              <Button className={'tact' + (m.scanning ? ' wait' : ' on')} onClick={() => app.findPads()}>
                {m.scanning ? 'Stop' : 'Szukaj'}
              </Button>
            )
          )}
          {d && <IconButton icon="gear" label={'Ustawienia: ' + d.name} onClick={() => app.openPad(d.address)} />}
        </span>
      </header>
    </section>
  );
}
/** Znalezione kontrolery i podpowiedź, co zrobić, gdy ich nie widać. */
function Found() {
  const app = useApp();
  const { devices: d } = app.core.motion;
  const { supported, on, granted } = d.status;
  return (
    <>
      {d.error && <p role="alert">{d.error}</p>}
      {!supported && (
        <p>
          {app.hasBluetooth
            ? 'Ten telefon nie ma Bluetooth LE.'
            : 'Kontrolery łączą się tylko w aplikacji na Androida. Tutaj wypróbujesz tryby z symulatorem.'}
        </p>
      )}
      {supported && d.list.length > 0 && !on && <p>Bluetooth jest wyłączony. „Szukaj” go włączy.</p>}
      {supported && d.list.length > 0 && on && !granted && (
        <p>Aplikacja nie ma zgody na Bluetooth. Dotknij „Szukaj” i wybierz „Zezwól”.</p>
      )}
      {supported && !d.list.length && !d.scanning && !d.found.size && (
        <p>Obudź TRIKI przyciskiem i dotknij „Szukaj kontrolera”. Możesz połączyć dwa naraz.</p>
      )}
      {d.scanning && !d.found.size && (
        <p>Szukam. Naciśnij przycisk na TRIKI, żeby go obudzić. Aplikacja Żappka nie może być z nim połączona.</p>
      )}
      {[...d.found.values()].map((f) => (
        <Item
          key={f.address}
          name={f.name}
          text={`Sygnał ${f.rssi} dBm. Dotknij, aby połączyć`}
          icon="bt"
          onClick={() => d.add(f)}
        />
      ))}
    </>
  );
}
export function PadsTab() {
  const app = useApp();
  useRadio();
  const { devices: d, simulated } = app.core.motion;
  const live = d.list.filter((x) => x.status === 'live').length;
  const spare = d.list.filter((x) => !x.saved.side);
  return (
    <>
      <Head topic="motion">Kontrolery</Head>
      <Found />
      {SIDES.map((s) => (
        <Unit key={s.id} side={s.id} />
      ))}
      {live === 2 && (
        <Button className="wide" onClick={() => d.assign(d.list.find((x) => x.saved.side === 'L')!, 'R')}>
          <Icon name="swap" />
          Zamień lewy z prawym
        </Button>
      )}
      {spare.length > 0 && <Head>Bez przypisanej ręki</Head>}
      {spare.map((x) => (
        <Item key={x.address} name={x.name} text={STATUS[x.status]} icon="bt" onClick={() => app.openPad(x.address)} />
      ))}
      <Switch id="motion.sim" label="Symulator kontrolerów" on={simulated} onChange={(v) => app.simulateMotion(v)} />
      <Profiles />
    </>
  );
}
/** Ustawienia jednego kontrolera, w oknie nad stroną. */
export function PadCard() {
  const app = useApp();
  const d = app.core.motion.devices.list.find((x) => x.address === app.pad);
  if (!d) return null;
  return (
    <div className="veil" onClick={() => app.openPad(null)}>
      <div className="card" role="dialog" aria-label={'Ustawienia: ' + d.name} onClick={(e) => e.stopPropagation()}>
        <header>
          <h3>{d.name}</h3>
          <IconButton icon="close" label="Zamknij" onClick={() => app.openPad(null)} />
        </header>
        <div className="scroll">
          <Pad d={d} />
        </div>
      </div>
    </div>
  );
}
/** Szybki panel nad instrumentem: stan, środek i tryb. Reszta jest na pełnej stronie. */
export function QuickMotion() {
  const app = useApp();
  useRadio();
  const { config } = app.core.motion;
  return (
    <>
      <Found />
      {SIDES.map((s) => (
        <Unit key={s.id} side={s.id} />
      ))}
      <Head topic="motion.mode">Tryb gry</Head>
      <ModeChips line />
      <p>{modeOf(config.mode).d}</p>
      <Button className="wide" onClick={() => app.show('pads', 'full')}>
        Wszystkie ustawienia
      </Button>
    </>
  );
}
function Pad({ d }: { d: Device }) {
  const app = useApp();
  const { devices: m } = app.core.motion;
  const { side } = d.saved;
  const on = d.status !== 'off' && d.status !== 'asleep';
  return (
    <>
      <p>
        {STATUS[d.status]}
        {d.sim ? ', na niby' : ''}
        {d.battery !== null ? `, bateria ${d.battery}%` : ''}
        {d.rssi !== null && d.status === 'live' ? `, sygnał ${d.rssi} dBm` : ''}
      </p>
      <Choice
        value={side ?? ''}
        options={[...SIDES.map((s) => [s.id as string, s.name] as const), ['', 'Brak'] as const]}
        onChange={(v) => m.assign(d, (v || null) as SideId | null)}
      />
      <input
        type="text"
        id={'pad-' + d.address}
        aria-label="Nazwa kontrolera"
        placeholder={d.saved.name}
        maxLength={24}
        defaultValue={d.saved.alias}
        onBlur={(e) => m.rename(d, e.currentTarget.value)}
      />
      <div className="row">
        <Button className="grow" onClick={() => (on ? m.disconnect(d) : app.connectPad(d))}>
          {on ? 'Rozłącz' : 'Połącz'}
        </Button>
        {!d.sim && (
          <Button
            className="grow"
            onClick={() => {
              app.openPad(null);
              m.forget(d);
            }}
          >
            Zapomnij
          </Button>
        )}
      </div>
      {side && <Reset key={side} side={side} />}
    </>
  );
}

// --- tryb gry ---
/** Wybór strony wspólny dla wszystkich sekcji. Kropka ma kolor kontrolera. */
function SidePick() {
  const app = useApp();
  return (
    <div className="seg side">
      {SIDES.map((s) => (
        <button
          key={s.id}
          type="button"
          className={s.id === app.hand ? 'sel' : ''}
          aria-pressed={s.id === app.hand}
          onClick={() => app.setHand(s.id)}
        >
          <i style={{ background: app.core.motion.config.hands[s.id].color }} />
          {s.name}
        </button>
      ))}
    </div>
  );
}
function ModeChips({ line }: { line?: boolean }) {
  const m = useApp().core.motion;
  return (
    <div className={'chips' + (line ? ' line' : '')}>
      {MOTION_MODES.map((x) => (
        <button
          key={x.id}
          type="button"
          className={x.id === m.config.mode ? 'sel' : ''}
          aria-pressed={x.id === m.config.mode}
          onClick={() => m.setMode(x.id as ModeId)}
        >
          {x.name}
        </button>
      ))}
    </div>
  );
}
export function ModeTab() {
  const app = useApp();
  const m = app.core.motion;
  const def = modeOf(m.config.mode);
  const h = m.config.hands[app.hand];
  const set = (o: Partial<HandConfig>) => m.edit(app.hand, o);
  const live = m.engine.hands.filter((x) => x.live).length;
  const kit = INSTRUMENTS.filter((i) => i.cat === 'Percussion').map((i) => [i.id, i.name] as const);
  const played = h.role === 'note' || h.role === 'harmony';
  const tonal = app.state.tonal;
  return (
    <>
      <Head topic="motion.mode">Tryb</Head>
      <ModeChips />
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
          {played && (
            <div className="se">
              <div className="hd">
                <label htmlFor="m-sound">Brzmienie</label>
                <Info topic="motion.sound" name="Brzmienie" />
              </div>
              <Pick
                id="m-sound"
                label="Brzmienie kontrolera"
                value={h.sound}
                groups={soundGroups(app)}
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
      {played && (
        <section className="sec">
          <Head topic="motion.quant">Nuty</Head>
          <div className="grid">
            <Field
              id="motion.quant"
              label="Trafianie w nuty"
              value={h.quant}
              options={list(QUANTS)}
              onChange={(v) => set({ quant: v as Quant })}
            />
            {h.role === 'note' && (
              <Field
                id="motion.chord"
                label="Akord"
                value={h.chord}
                options={[
                  ...Object.entries(CHORDS).map(([k, [n]]) => [k, n] as const),
                  ['twist', 'Obrotem dłoni'] as const
                ]}
                onChange={(v) => set({ chord: v as HandConfig['chord'] })}
              />
            )}
            <Field
              id="motion.key"
              label="Tonacja"
              value={h.root === null ? '' : String(h.root)}
              options={[['', `Domyślna: ${ROOTS[tonal.root]}`], ...ROOTS.map((n, i) => [String(i), n] as const)]}
              onChange={(v) => set({ root: v ? Number(v) : null })}
            />
            {h.quant !== 'chromatic' && (
              <Field
                id="motion.key"
                scope="s"
                label="Skala"
                value={h.scale ?? ''}
                options={[
                  ['', 'Domyślna: ' + SCALES[tonal.scale][0]],
                  ...Object.entries(SCALES).map(([k, [n]]) => [k, n] as const)
                ]}
                onChange={(v) => set({ scale: v || null })}
              />
            )}
            <Field
              id="motion.key"
              scope="o"
              label="Najniższa oktawa"
              value={h.oct === null ? '' : String(h.oct)}
              options={[['', `Domyślna: ${tonal.oct}`], ...FIVE]}
              onChange={(v) => set({ oct: v ? Number(v) : null })}
            />
            <Field
              id="motion.key"
              scope="n"
              label="Ile oktaw"
              value={h.octs === null ? '' : String(h.octs)}
              options={[['', `Domyślnie: ${tonal.octs}`], ...FIVE]}
              onChange={(v) => set({ octs: v ? Number(v) : null })}
            />
            <Knob
              id="motion.glide"
              label="Przejście"
              value={h.glide ?? -0.02}
              min={-0.02}
              max={0.6}
              show={(v) => (v < 0 ? 'domyślnie' : Math.round(v * 1000) + ' ms')}
              onChange={(v) => set({ glide: v < 0 ? null : v })}
            />
          </div>
        </section>
      )}
      <section className="sec">
        <Head>Głośność i kolor</Head>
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
      </section>
    </>
  );
}
const FIVE = [1, 2, 3, 4, 5].map((n) => [String(n), String(n)] as const);
/** Wszystkie brzmienia do wyboru dla kontrolera albo strefy. */
export const soundGroups = (app: AppController, current = true) => [
  ...(current ? [{ items: [['', 'Bieżące']] as const }] : []),
  { label: 'Zestawy', items: [...app.lib.user, ...MASTERS].map((x) => ['s:' + x.id, x.name] as const) },
  ...allGroups('i:')
];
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
        <Item
          key={p.id}
          name={p.name}
          text={modeOf(p.mode).name}
          on={p.id === m.profile}
          onClick={() => m.loadProfile(p.id)}
        >
          <IconButton icon="trash" label={'Usuń profil ' + p.name} onClick={() => m.removeProfile(p.id)} />
        </Item>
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

// --- ruch i kalibracja ---
/** Podgląd punktów: pokazuje to, co zagra, po wszystkich filtrach. */
function Aim({ numbers }: { numbers?: boolean }) {
  const app = useApp();
  const m = app.core.motion;
  const view = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDListElement>(null);
  useFrame(app, () => {
    const box = view.current;
    if (!box) return;
    m.engine.hands.forEach((h, i) => {
      const dot = box.children[i + 1] as HTMLElement;
      dot.hidden = !h.live;
      dot.style.left = h.x * 100 + '%';
      dot.style.top = (1 - h.y) * 100 + '%';
      dot.style.background = m.config.hands[h.side].color;
      dot.classList.toggle('on', h.active);
    });
    if (!text.current) return;
    const h = m.engine.hand(app.hand);
    const e = euler(h.orient.relative);
    const deg = (v: number) => (h.live ? Math.round(v) + '°' : '-');
    const v = [deg(e.pitch), deg(e.roll), deg(e.yaw), deg(h.orient.pose.twist)];
    text.current.querySelectorAll('dd').forEach((x, i) => {
      if (x.textContent !== v[i]) x.textContent = v[i];
    });
  });
  return (
    <div className="aim">
      <div className="field" ref={view} role="img" aria-label="Położenie punktów na ekranie">
        <s />
        {SIDES.map((s) => (
          <i key={s.id} />
        ))}
      </div>
      {numbers && (
        <dl className="facts" ref={text}>
          {['Pitch', 'Roll', 'Yaw', 'Obrót'].map((x) => (
            <Fragment key={x}>
              <dt>{x}</dt>
              <dd>-</dd>
            </Fragment>
          ))}
        </dl>
      )}
    </div>
  );
}
const GUIDE: Record<CalStep, [title: string, text: string]> = {
  still: ['Odłóż kontroler', 'Połóż go na stole i nie dotykaj. Mierzę czujnik w spoczynku.'],
  neutral: ['Weź go do ręki', 'Trzymaj tak, jak będziesz grać, i zatrzymaj rękę na sekundę. To będzie środek.'],
  right: ['Przechyl w prawo', 'Przechyl kontroler w swoje prawo i przytrzymaj. Dzięki temu wiem, jak go trzymasz.'],
  range: [
    'Przechyl w cztery strony',
    'W lewo, w prawo, do przodu i do siebie, tak daleko, jak wygodnie. Potem wróć na środek.'
  ],
  done: ['Gotowe', 'Porusz kontrolerem i sprawdź, czy punkt idzie za ręką.']
};
/** Kalibracja krok po kroku. Każdy krok zalicza się sam, gdy kontroler zrobi to, o co chodzi. */
function Guide({ cal, side }: { cal: Calibrator; side: SideId }) {
  const app = useApp();
  const m = app.core.motion;
  const bar = useRef<HTMLElement>(null);
  const n = CAL_STEPS.indexOf(cal.step);
  useFrame(app, () => {
    if (bar.current) bar.current.style.transform = `scaleX(${cal.progress})`;
  });
  const [title, text] = GUIDE[cal.step];
  const { result: r } = cal;
  return (
    <section className="unit guide" aria-label="Kalibracja">
      <small>
        Krok {Math.min(n + 1, 4)} z 4, {side === 'L' ? 'lewy' : 'prawy'} kontroler
      </small>
      <h3>{title}</h3>
      <p role="status">{text}</p>
      {cal.step !== 'done' && (
        <div className="meter">
          <i ref={bar} />
        </div>
      )}
      <Aim />
      {cal.step === 'done' && (
        <dl className="facts">
          <dt>Błąd żyroskopu</dt>
          <dd>{r.bias ? 'zmierzony' : 'pominięty'}</dd>
          <dt>Kierunek w prawo</dt>
          <dd>{r.right ? 'zapamiętany' : 'bez zmian'}</dd>
          <dt>Kąt do brzegu</dt>
          <dd>{r.range ? r.range + '°' : 'bez zmian'}</dd>
          <dt>Drżenie ręki</dt>
          <dd>{r.tremor === undefined ? '-' : r.tremor.toFixed(1).replace('.', ',') + '°'}</dd>
        </dl>
      )}
      <div className="row">
        {cal.step === 'done' ? (
          <>
            <Button onClick={() => cal.again()}>Od nowa</Button>
            <Button
              className="on"
              onClick={() => {
                m.applyCalibration(side);
                app.toast('Kalibracja zapisana');
              }}
            >
              Zapisz
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => app.cancelCalibration(side)}>Przerwij</Button>
            <Button onClick={() => cal.skip()}>Pomiń krok</Button>
          </>
        )}
      </div>
    </section>
  );
}
export function FeelTab() {
  const app = useApp();
  const m = app.core.motion;
  const c = m.config.hands[app.hand];
  const h = m.engine.hand(app.hand);
  // ruszony suwak oznacza własne ustawienia
  const tune = (o: Partial<HandConfig>) => m.edit(app.hand, { ...o, feel: 'custom' });
  const set = (o: Partial<HandConfig>) => m.edit(app.hand, o);
  const deg = (v: number) => Math.round(v) + '°';
  if (h.cal) return <Guide cal={h.cal} side={app.hand} />;
  return (
    <>
      <SidePick />
      <Aim numbers />
      <Button className="wide on" disabled={!h.live} onClick={() => app.calibrate(app.hand)}>
        Kalibracja krok po kroku
      </Button>
      <div className="row">
        <Button className="grow" disabled={!h.live} onClick={() => app.centerPad(app.hand)}>
          <Icon name="target" />
          Ustaw środek
        </Button>
        <Info topic="motion.center" name="Kalibracja" />
      </div>
      {!h.live && <p>Połącz kontroler z tej strony, żeby go skalibrować.</p>}
      <Head topic="motion.feel">Charakter ruchu</Head>
      <div className="chips">
        {(Object.keys(FEELS) as (keyof typeof FEELS)[]).map((k) => (
          <button
            key={k}
            type="button"
            className={k === c.feel ? 'sel' : ''}
            aria-pressed={k === c.feel}
            onClick={() => set({ feel: k, ...FEELS[k].v })}
          >
            {FEELS[k].name}
          </button>
        ))}
        {c.feel === 'custom' && (
          <button type="button" className="sel" aria-pressed>
            Własny
          </button>
        )}
      </div>
      <p>{c.feel === 'custom' ? 'Twoje ustawienia. Wybierz profil, żeby zacząć od nowa.' : FEELS[c.feel].d}</p>
      <Fold title="Dokładne ustawienia">
        <div className="grid">
          <Knob
            id="motion.sens"
            label="Czułość"
            value={c.sens}
            min={0.3}
            max={3}
            show={(v) => '×' + v.toFixed(1).replace('.', ',')}
            onChange={(sens) => tune({ sens })}
          />
          <Knob
            id="motion.range"
            label="Kąt do brzegu"
            value={c.range}
            min={15}
            max={80}
            show={deg}
            onChange={(range) => tune({ range })}
          />
          <Knob
            id="motion.curve"
            label="Precyzja środka"
            value={c.curve}
            min={0}
            max={1}
            show={pct}
            onChange={(curve) => tune({ curve })}
          />
          <Knob
            id="motion.accel"
            label="Szybki ruch"
            value={c.accel}
            min={0}
            max={1}
            show={(v) => '+' + Math.round(v * 50) + '%'}
            onChange={(accel) => tune({ accel })}
          />
          <Knob
            id="motion.smooth"
            label="Wygładzanie"
            value={c.smooth}
            min={0}
            max={1}
            show={pct}
            onChange={(smooth) => tune({ smooth })}
          />
          <Knob
            id="motion.dead"
            label="Martwa strefa"
            value={c.dead}
            min={0}
            max={0.3}
            show={pct}
            onChange={(dead) => tune({ dead })}
          />
          <Knob
            id="motion.limit"
            label="Limit skoków"
            value={c.limit === 0 ? 8.1 : c.limit}
            min={1}
            max={8.1}
            show={(v) => (v > 8 ? 'wyłączone' : v.toFixed(1).replace('.', ',') + '/s')}
            onChange={(v) => tune({ limit: v > 8 ? 0 : v })}
          />
          <Knob
            id="motion.predict"
            label="Wyprzedzanie"
            value={c.predict}
            min={0}
            max={40}
            show={(v) => (v < 1 ? 'wyłączone' : Math.round(v) + ' ms')}
            onChange={(v) => tune({ predict: v < 1 ? 0 : Math.round(v) })}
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
        <Switch id="motion.axes" label="Odwróć boki" on={c.invX} onChange={(invX) => set({ invX })} />
        <Switch id="motion.axes" label="Odwróć przód" on={c.invY} onChange={(invY) => set({ invY })} />
        <Switch id="motion.axes" label="Zamień osie" on={c.swap} onChange={(swap) => set({ swap })} />
      </Fold>
      <Locks />
      <Reset key={app.hand} side={app.hand} />
    </>
  );
}

// --- własne gesty ---
/** Rysuje ślad gestu: oś pozioma to ruch na boki, pionowa przód–tył. */
function TraceView({ list }: { list: readonly Trace[] }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    g.clearRect(0, 0, c.width, c.height);
    g.lineCap = g.lineJoin = 'round';
    const w = c.width / Math.max(1, list.length);
    list.forEach((t, n) => {
      g.strokeStyle = COLORS[n % COLORS.length][0];
      g.lineWidth = 5;
      g.beginPath();
      for (let i = 0; i < t.p.length; i += 3)
        g.lineTo(w * (n + 0.5) + t.p[i] * 26, c.height / 2 - (t.p[i + 1] + t.p[i + 2] * 0.35) * 26);
      g.stroke();
    });
  }, [list]);
  return <canvas className="trace" ref={cv} width={640} height={168} />;
}
export function GesturesTab() {
  const app = useApp();
  const { lab, engine } = app.core.motion;
  const [name, setName] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  useEffect(
    () => () => {
      lab.capture(null);
    },
    [lab]
  );
  const g = lab.get(open);
  if (g) {
    const rec = lab.recording === g.id;
    const ready = lab.ready(g);
    const need = MIN_SAMPLES - g.samples.length;
    return (
      <>
        <div className="bar">
          <IconButton icon="back" label="Wszystkie gesty" onClick={() => setOpen(null)} />
          <input
            type="text"
            id="gest-name"
            key={g.id}
            aria-label="Nazwa gestu"
            maxLength={24}
            defaultValue={g.name}
            onBlur={(e) => lab.edit(g.id, { name: e.currentTarget.value.trim() || g.name })}
          />
        </div>
        <TraceView list={g.samples} />
        <p role="status">
          {rec
            ? `Wykonaj gest i zatrzymaj rękę. Nagrane powtórzenia: ${g.samples.length}`
            : ready
              ? `Nagrane powtórzenia: ${g.samples.length}. Gest działa.`
              : `Nagraj ten sam ruch jeszcze ${need} ${need === 1 ? 'raz' : 'razy'}. Zaczynaj i kończ bez ruchu.`}
        </p>
        <div className="row">
          <Button
            className={'grow ' + (rec ? 'hot' : 'on')}
            disabled={!engine.any || (!rec && g.samples.length >= MAX_SAMPLES)}
            onClick={() => lab.capture(rec ? null : g.id)}
          >
            {rec ? 'Zakończ' : 'Nagraj powtórzenia'}
          </Button>
          <Button disabled={!g.samples.length} onClick={() => lab.clear(g.id)}>
            Wyczyść
          </Button>
        </div>
        {!engine.any && <p>Do nagrania gestu połącz kontroler.</p>}
        <div className="grid">
          <Field
            id="motion.gesture"
            label="Co robi"
            value={g.action}
            options={list(ACTIONS)}
            onChange={(v) => lab.edit(g.id, { action: v as Action })}
          />
          <Field
            id="motion.when"
            label="Kiedy działa"
            value={g.when}
            options={list(WHEN)}
            onChange={(v) => lab.edit(g.id, { when: v as When })}
          />
          <Knob
            id="motion.match"
            label="Tolerancja"
            value={g.sens}
            min={0}
            max={1}
            show={(v) => (v < 0.34 ? 'dokładnie' : v < 0.67 ? 'zwykła' : 'luźno')}
            onChange={(sens) => lab.edit(g.id, { sens })}
          />
        </div>
        <Button
          className="wide"
          onClick={() => {
            setOpen(null);
            lab.remove(g.id);
          }}
        >
          Usuń gest
        </Button>
      </>
    );
  }
  const { last } = lab;
  return (
    <>
      <Head topic="motion.lab">Moje gesty</Head>
      <p>Naucz aplikację własnego ruchu, na przykład zygzaka, koła albo ósemki, i wybierz, co ma robić.</p>
      {lab.list.map((x) => (
        <Item
          key={x.id}
          name={x.name}
          text={lab.ready(x) ? ACTIONS[x.action] : `Nagrane powtórzenia: ${x.samples.length} z ${MIN_SAMPLES}`}
          icon="motion"
          onClick={() => setOpen(x.id)}
        />
      ))}
      {lab.list.length < MAX_GESTURES && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            const made = lab.create(name);
            setName('');
            if (made) setOpen(made.id);
          }}
        >
          <input
            type="text"
            id="gest-new"
            maxLength={24}
            placeholder="Nazwa, np. Zygzak"
            aria-label="Nazwa nowego gestu"
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
          />
          <button type="submit" className="btn on">
            Dodaj
          </button>
        </form>
      )}
      {lab.list.some((x) => lab.ready(x)) && (
        <section className="sec">
          <header>
            <Head>Wypróbuj</Head>
            <Button className={lab.testing ? 'on' : ''} pressed={lab.testing} onClick={() => lab.test(!lab.testing)}>
              {lab.testing ? 'Zakończ próbę' : 'Próba'}
            </Button>
          </header>
          {lab.testing && (
            <>
              <p role="status">
                {!last
                  ? 'Wykonaj gest. Akcje są teraz wyłączone.'
                  : last.ok
                    ? `Rozpoznano: ${last.name}, podobieństwo ${last.score}%`
                    : last.name
                      ? `Nie rozpoznano. Najbliżej: ${last.name}, ${last.score}%`
                      : 'Nie rozpoznano'}
              </p>
              {lab.seen && <TraceView list={[lab.seen]} />}
            </>
          )}
        </section>
      )}
    </>
  );
}

// --- przypisania ---
export function MapTab() {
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
          <IconButton icon="trash" label={'Usuń przypisanie ' + TARGETS[r.dst]} onClick={() => route(i, null)} />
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
export function Diagnostics() {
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
