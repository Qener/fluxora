import type { CSSProperties, ReactNode } from 'react';
import { clamp } from '../engine/util.ts';
import { useApp } from './context.ts';
import type { SliderSpec } from './params.ts';

// Kontrolki powiązane ścieżką („fx.rev") z ustawieniami silnika.

function read(state: object, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], state);
}
const htmlId = (path: string) => 'p-' + path.replace('.', '-');

export function Slider({ path, label, min, max, format, exp }: SliderSpec) {
  const app = useApp();
  const value = read(app.state, path) as number;
  const u = clamp(exp ? Math.log(value / min) / Math.log(max / min) : (value - min) / (max - min));
  const set = (v: number) => app.settings.set(path, exp ? min * (max / min) ** v : min + v * (max - min));
  return (
    <label className="sl">
      <span>
        {label}
        <output>{format(value)}</output>
      </span>
      <input
        type="range"
        id={htmlId(path)}
        min={0}
        max={1000}
        step={1}
        value={Math.round(u * 1000)}
        style={{ '--v': u * 100 + '%' } as CSSProperties}
        onChange={(e) => set(Number(e.currentTarget.value) / 1000)}
      />
    </label>
  );
}
export const Sliders = ({ specs }: { specs: SliderSpec[] }) => (
  <>
    {specs.map((s) => (
      <Slider key={s.path} {...s} />
    ))}
  </>
);

interface SelectProps {
  path: string;
  label: string;
  options: readonly (readonly [string | number, string])[];
}
export function Select({ path, label, options }: SelectProps) {
  const app = useApp();
  const numeric = typeof options[0][0] === 'number';
  return (
    <label className="se">
      <span>{label}</span>
      <select
        id={htmlId(path)}
        value={String(read(app.state, path))}
        onChange={(e) => app.settings.set(path, numeric ? Number(e.currentTarget.value) : e.currentTarget.value)}
      >
        {options.map(([k, n]) => (
          <option key={k} value={String(k)}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}

interface SwitchProps {
  label: string;
  hint?: string;
  on: boolean;
  onChange: (v: boolean) => void;
}
export function Switch({ label, hint, on, onChange }: SwitchProps) {
  return (
    <button type="button" role="switch" className="sw" aria-checked={on} onClick={() => onChange(!on)}>
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <i />
    </button>
  );
}

export function Group({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      <div className="grid">{children}</div>
    </section>
  );
}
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
}
export function Choice<T extends string>({ value, options, onChange }: ChoiceProps<T>) {
  return (
    <div className="modes">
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
