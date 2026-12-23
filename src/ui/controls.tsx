import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { HelpId } from '../help/content.ts';
import type { Topic } from '../help/system.ts';
import { clamp } from '../engine/util.ts';
import { useApp } from './context.ts';
import { fold } from './fold.ts';
import { Icon, type IconName } from './Icon.tsx';
import {
  type ChoiceId,
  CHOICES,
  format,
  isParam,
  type ParamId,
  PARAMS,
  type ParamSpec,
  parse,
  shortLabel
} from './params.ts';

// Kontrolki powiązane identyfikatorem („fx.rev”) z ustawieniami silnika i z opisem w pomocy.

const htmlId = (path: string) => 'p-' + path.replace('.', '-');

/** Ikona ⓘ. Widoczny znak jest mały, obszar dotyku większy. */
export function Info({ topic, name }: { topic: Topic | HelpId; name: string }) {
  const app = useApp();
  return (
    <button
      type="button"
      className="info"
      data-topic={typeof topic === 'string' ? topic : undefined}
      aria-label={'Pomoc: ' + name}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        app.info(topic);
      }}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.6" />
        <path d="M8 7.2v3.9M8 4.7v.2" />
      </svg>
    </button>
  );
}

export function Slider({ id }: { id: ParamId }) {
  const app = useApp();
  const { label, min, max, exp } = PARAMS[id] as ParamSpec;
  const value = app.settings.get(id) as number;
  const u = clamp(exp ? Math.log(value / min) / Math.log(max / min) : (value - min) / (max - min));
  const set = (v: number) => app.settings.set(id, exp ? min * (max / min) ** v : min + v * (max - min));
  const base = app.settings.original(id);
  const changed = typeof base === 'number' && Math.abs(base - value) > (max - min) * 0.002;
  return (
    <div className={'sl' + (app.locks.has(id) ? ' locked' : '')}>
      <div className="hd">
        <label htmlFor={htmlId(id)}>{shortLabel(id)}</label>
        {/* po zmianie w miejscu pomocy jest przywracanie, żeby nazwa i wartość mieściły się w jednym wierszu */}
        {!changed && <Info topic={id} name={label} />}
        <span className="vals">
          <button
            type="button"
            className={'val' + (changed ? ' mod' : '')}
            aria-label={`${label}: ${format(id, value)}. Wpisz wartość`}
            onClick={() => app.edit(id)}
          >
            {format(id, value)}
          </button>
          {changed && (
            <button
              type="button"
              className="back1"
              aria-label={`${label}: przywróć ${format(id, base)}`}
              onClick={() => app.settings.set(id, base)}
            >
              <Icon name="reset" />
            </button>
          )}
        </span>
      </div>
      <input
        type="range"
        id={htmlId(id)}
        min={0}
        max={1000}
        step={1}
        value={Math.round(u * 1000)}
        aria-valuetext={format(id, value)}
        style={{ '--v': u * 100 + '%' } as CSSProperties}
        onChange={(e) => set(Number(e.currentTarget.value) / 1000)}
      />
    </div>
  );
}

export function Select({ id }: { id: ChoiceId }) {
  const app = useApp();
  const { options } = CHOICES[id] as { options: [string | number | boolean, string][] };
  return (
    <Field
      id={id}
      label={shortLabel(id)}
      value={String(app.settings.get(id))}
      options={options.map(([k, n]) => [String(k), n])}
      onChange={(v) => app.settings.set(id, options.find(([k]) => String(k) === v)![0])}
    />
  );
}
interface FieldProps {
  id: HelpId;
  label: string;
  value: string;
  options: readonly (readonly [string, string, string?])[];
  onChange: (v: string) => void;
  /** Przedrostek identyfikatora HTML, gdy pole powtarza się na ekranie. */
  scope?: string;
}
export function Field({ id, label, value, options, onChange, scope = '' }: FieldProps) {
  return (
    <div className="se">
      <div className="hd">
        <label htmlFor={scope + htmlId(id)}>{label}</label>
        <Info topic={id} name={label} />
      </div>
      {options.length <= INLINE ? (
        <Strip id={scope + htmlId(id)} label={label} value={value} items={options} onPick={onChange} />
      ) : (
        <Pick id={scope + htmlId(id)} label={label} value={value} groups={[{ items: options }]} onPick={onChange} />
      )}
    </div>
  );
}
export interface PickGroup {
  label?: string;
  /** Wartość, nazwa i opcjonalnie tło kolorowej kropki. */
  items: readonly (readonly [string, string, string?])[];
}
export interface MenuState {
  label: string;
  value: string;
  groups: PickGroup[];
  onPick: (v: string) => void;
}
/** Do tylu możliwości widać od razu w przesuwanym rzędzie. Dłuższe otwierają listę. */
const INLINE = 9;
/** Wybór jednym dotknięciem: przesuwany rząd, który sam pokazuje wybraną pozycję. */
export function Strip({ id, label, value, items, onPick }: StripProps) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = box.current;
    const e = b?.querySelector<HTMLElement>('.sel');
    if (b && e) b.scrollLeft = e.offsetLeft - (b.clientWidth - e.offsetWidth) / 2;
  }, [value]);
  return (
    <div className="strip" id={id} role="group" aria-label={label} ref={box}>
      {items.map(([k, name, dot]) => (
        <button
          key={k}
          type="button"
          className={k === value ? 'sel' : ''}
          aria-pressed={k === value}
          onClick={() => onPick(k)}
        >
          {dot && <i style={{ background: dot }} />}
          {name}
        </button>
      ))}
    </div>
  );
}
interface StripProps {
  id: string;
  label: string;
  value: string;
  items: PickGroup['items'];
  onPick: (v: string) => void;
}
/** Lista wyboru w stylu aplikacji. Zastępuje okno systemowe Androida, które zasłania cały ekran. */
export function Pick({ id, ...menu }: MenuState & { id: string }) {
  const app = useApp();
  const now = menu.groups.flatMap((g) => g.items).find(([k]) => k === menu.value);
  return (
    <button
      type="button"
      id={id}
      className="pick"
      aria-haspopup="listbox"
      aria-label={`${menu.label}: ${now?.[1] ?? ''}`}
      onClick={() => app.openMenu(menu)}
    >
      {now?.[2] && <i style={{ background: now[2] }} />}
      <span>{now?.[1]}</span>
      <Icon name="down" />
    </button>
  );
}
export function Menu() {
  const m = useApp().menu;
  return m && <MenuCard key={m.label} m={m} />;
}
/** Od tylu pozycji lista ma wyszukiwarkę. */
const LONG = 16;
function MenuCard({ m }: { m: MenuState }) {
  const app = useApp();
  const list = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState('');
  const word = fold(q.trim());
  const groups = word
    ? m.groups
        .map((g) => ({ ...g, items: g.items.filter(([, n]) => fold(n + ' ' + (g.label ?? '')).includes(word)) }))
        .filter((g) => g.items.length)
    : m.groups;
  const long = m.groups.reduce((n, g) => n + g.items.length, 0) > LONG;
  const named = groups.filter((g) => g.label);
  useEffect(() => {
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'center' });
  }, [m]);
  return (
    <div className="veil" onClick={() => app.openMenu(null)}>
      <div className="card menu" role="dialog" aria-label={m.label} onClick={(e) => e.stopPropagation()}>
        <header>
          <h3>{m.label}</h3>
          {long && (
            <input
              type="search"
              id="menu-find"
              placeholder="Szukaj"
              aria-label={'Szukaj: ' + m.label}
              autoComplete="off"
              value={q}
              onChange={(e) => setQ(e.currentTarget.value)}
            />
          )}
          <button type="button" className="del" aria-label="Zamknij" onClick={() => app.openMenu(null)}>
            <Icon name="close" />
          </button>
        </header>
        {long && named.length > 1 && (
          <div className="strip jump">
            {named.map((g) => (
              <button
                key={g.label}
                type="button"
                onClick={() => {
                  const e = list.current?.querySelector<HTMLElement>(`[data-g="${g.label}"]`);
                  if (e && list.current) list.current.scrollTop = e.offsetTop - list.current.offsetTop;
                }}
              >
                {g.label}
              </button>
            ))}
          </div>
        )}
        <div className="scroll" role="listbox" ref={list}>
          {!groups.length && <p>Nic nie pasuje. Spróbuj krótszego słowa.</p>}
          {groups.map((g, n) => (
            <section key={g.label ?? n} data-g={g.label}>
              {g.label && <h4>{g.label}</h4>}
              <div className="opts">
                {g.items.map(([k, name, dot]) => (
                  <button
                    key={k}
                    type="button"
                    role="option"
                    data-v={k}
                    aria-selected={k === m.value}
                    onClick={() => {
                      app.openMenu(null);
                      m.onPick(k);
                    }}
                  >
                    {dot && <i style={{ background: dot }} />}
                    <span>{name}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
/** Siatka kontrolek z listy identyfikatorów. */
export const Controls = ({ ids }: { ids: readonly (ParamId | ChoiceId)[] }) => (
  <div className="grid">
    {ids.map((id) => (isParam(id) ? <Slider key={id} id={id} /> : <Select key={id} id={id} />))}
  </div>
);

interface SwitchProps {
  id: HelpId;
  label: string;
  on: boolean;
  onChange: (v: boolean) => void;
}
export function Switch({ id, label, on, onChange }: SwitchProps) {
  return (
    <div className="sw">
      <span>{label}</span>
      <Info topic={id} name={label} />
      <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}>
        <i />
      </button>
    </div>
  );
}

export function Head({ children, topic, name }: { children?: ReactNode; topic?: Topic | HelpId; name?: string }) {
  return (
    <h2>
      {children}
      {topic && <Info topic={topic} name={name ?? String(children)} />}
    </h2>
  );
}
const opened = new Set<string>();
/** Sekcja zwijana. Pamięta stan do zamknięcia aplikacji. */
export function Fold({ title, children, start = false }: { title: string; children?: ReactNode; start?: boolean }) {
  // wyszukiwarka prowadzi do funkcji, która może leżeć w zwiniętym dziale
  const { target } = useApp();
  const [on, setOn] = useState(target !== null || opened.has(title) || (start && !opened.has('-' + title)));
  const flip = () => {
    opened.delete(title);
    opened.delete('-' + title);
    opened.add((on ? '-' : '') + title);
    setOn(!on);
  };
  return (
    <section className="fold">
      <button type="button" aria-expanded={on} onClick={flip}>
        <b>{title}</b>
        <Icon name="down" />
      </button>
      {on && <div className="in">{children}</div>}
    </section>
  );
}
/** Sekcja kontrolek z przywracaniem wartości domyślnych. Przycisk pojawia się dopiero po zmianie. */
export function Section({
  title,
  ids,
  topic,
  children,
  before
}: {
  title: string;
  ids: readonly (ParamId | ChoiceId)[];
  topic?: Topic | HelpId;
  children?: ReactNode;
  before?: ReactNode;
}) {
  const app = useApp();
  return (
    <section className="sec">
      <header>
        <Head topic={topic}>{title}</Head>
        {app.settings.changed(ids) && (
          <Button className="mini" label={'Przywróć sekcję ' + title} onClick={() => app.settings.resetGroup(ids)}>
            <Icon name="reset" />
            Przywróć
          </Button>
        )}
      </header>
      {before}
      <Controls ids={ids} />
      {children}
    </section>
  );
}
interface ItemProps {
  name: string;
  text?: string;
  on?: boolean;
  dot?: string;
  icon?: IconName;
  onClick: () => void;
  children?: ReactNode;
  wrap?: boolean;
}
/** Wiersz listy: duży obszar wyboru i przyciski po prawej. */
export const Item = ({ name, text, on, dot, icon, onClick, children, wrap }: ItemProps) => (
  <div className={'item' + (on ? ' sel' : '') + (wrap ? ' two' : '')}>
    <button type="button" className="main" aria-pressed={on} onClick={onClick}>
      {dot && <i className="orb" style={{ background: dot }} />}
      {icon && <Icon name={icon} />}
      <span>
        <b>{name}</b>
        {text && <small>{text}</small>}
      </span>
    </button>
    {children}
  </div>
);
interface ButtonProps {
  children?: ReactNode;
  onClick: () => void;
  className?: string;
  disabled?: boolean;
  pressed?: boolean;
  label?: string;
}
export function Button({ children, onClick, className = '', disabled, pressed, label }: ButtonProps) {
  return (
    <button
      type="button"
      className={'btn ' + className}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={label}
    >
      {children}
    </button>
  );
}
interface ChoiceProps<T extends string> {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
  className?: string;
}
export function Choice<T extends string>({ value, options, onChange, className = '' }: ChoiceProps<T>) {
  return (
    <div className={'seg ' + className}>
      {options.map(([k, n]) => (
        <button
          key={k}
          type="button"
          className={k === value ? 'sel' : ''}
          aria-pressed={k === value}
          onClick={() => onChange(k)}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

/** Okno wartości: wpisanie, wartość domyślna i kłódka generatora. */
export function ValueEditor() {
  const app = useApp();
  const id = app.editing;
  if (!id || !isParam(id)) return null;
  return <Editor key={id} id={id} />;
}
function Editor({ id }: { id: ParamId }) {
  const app = useApp();
  const spec = PARAMS[id] as ParamSpec;
  const [text, setText] = useState(format(id, app.settings.get(id) as number));
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  const base = app.settings.original(id);
  const done = () => {
    const v = parse(id, text);
    if (v === null) return app.toast('Wpisz liczbę, np. ' + format(id, (spec.min + spec.max) / 2));
    app.settings.set(id, v);
    app.edit(null);
  };
  const locked = app.locks.has(id);
  return (
    <div className="veil" onClick={() => app.edit(null)}>
      <form
        className="card edit"
        role="dialog"
        aria-label={spec.label}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          done();
        }}
      >
        <h3>{spec.label}</h3>
        <div className="row">
          <input
            ref={input}
            type="text"
            id="value-input"
            inputMode="text"
            autoComplete="off"
            aria-label="Wartość"
            value={text}
            onChange={(e) => setText(e.currentTarget.value)}
          />
          <button type="submit" className="btn on">
            Ustaw
          </button>
        </div>
        <p>
          Zakres: {format(id, spec.min)} do {format(id, spec.max)}
        </p>
        <div className="row wrap">
          <Button
            disabled={typeof base !== 'number'}
            onClick={() => {
              app.settings.set(id, base);
              app.edit(null);
            }}
          >
            Domyślna{typeof base === 'number' ? ': ' + format(id, base) : ''}
          </Button>
          <Button pressed={locked} className={locked ? 'on' : ''} onClick={() => app.lock(id)}>
            <Icon name={locked ? 'lock' : 'unlock'} />
            {locked ? 'Zablokowany w losowaniu' : 'Zablokuj w losowaniu'}
          </Button>
        </div>
      </form>
    </div>
  );
}
