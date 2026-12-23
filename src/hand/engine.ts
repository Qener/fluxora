import { perfOf } from '../engine/sound.ts';
import type { GestureEvent, Mod, Perf, Program } from '../engine/types.ts';
import { clamp } from '../engine/util.ts';
import type { TrackedHand } from './track.ts';

// Dłonie w powietrzu -> zwykłe gesty. Dalej idą przez FluxoraCore.input(), więc obraz, pętla i nagrywanie
// działają tak samo jak przy dotyku.

export type Style = 'theremin' | 'touch';
export const STYLES: Record<Style, string> = { theremin: 'Theremin', touch: 'Jak palec' };
const THEREMIN: Partial<Perf> = { snap: 0, y: 'volume', glide: 0.07, gate: false, strum: false };
export const HANDS = [
  { name: 'Dłoń 1', color: '#7affc4' },
  { name: 'Dłoń 2', color: '#ffd84a' }
] as const;

export interface HandHost {
  input(ev: GestureEvent): void;
  /** Bieżące brzmienie użytkownika. */
  prog(): Program;
  now(): number;
}
interface Note {
  id: string;
  x: number;
  y: number;
  speed: number;
  t: number;
  open: number;
}
/** Tyle bez nowej klatki oznacza, że aparat albo model stanął: dźwięk gaśnie, zamiast wisieć. */
export const STALL = 0.4;

export class AirHands {
  style: Style = 'theremin';
  private host: HandHost;
  private notes = new Map<number, Note>();
  private seq = 0;
  private fed = 0;
  private made: { base: Program; prog: Program } | null = null;

  constructor(host: HandHost) {
    this.host = host;
  }
  get playing() {
    return this.notes.size;
  }
  setStyle(s: Style) {
    if (s === this.style) return;
    this.release();
    this.style = s;
  }
  /** Ten sam obiekt, dopóki brzmienie się nie zmieni: nagranie i pętla rozpoznają go po tożsamości. */
  private program(): Program {
    const base = this.host.prog();
    if (this.style === 'touch') return base;
    if (this.made?.base !== base) this.made = { base, prog: { ...base, perf: { ...perfOf(base), ...THEREMIN } } };
    return this.made!.prog;
  }
  private event(type: GestureEvent['type'], slot: number, n: Note): GestureEvent {
    // rozchylenie palców otwiera filtr; w pół zamknięta dłoń brzmi ciemniej
    const mod: Mod = { cut: (clamp(n.open) - 0.8) * 2.2 };
    return {
      type,
      id: n.id,
      src: 'live',
      lane: 'air' + slot,
      label: HANDS[slot].name,
      ctl: 'air' + slot,
      finger: slot,
      x: n.x,
      y: n.y,
      speed: n.speed,
      swirl: 0,
      press: 0,
      mod
    };
  }
  update(hands: readonly TrackedHand[]) {
    const t = (this.fed = this.host.now());
    const on = hands.filter((h) => h.playing);
    for (const [slot, n] of this.notes)
      if (!on.some((h) => h.slot === slot)) {
        this.notes.delete(slot);
        this.host.input(this.event('up', slot, n));
      }
    for (const h of on) {
      const old = this.notes.get(h.slot);
      if (!old) {
        const n: Note = { id: 'a' + this.seq++, x: h.x, y: h.y, speed: 0, t, open: h.open };
        this.notes.set(h.slot, n);
        this.host.input({ ...this.event('down', h.slot, n), prog: this.program(), follow: true });
        continue;
      }
      const dt = Math.max(0.004, t - old.t);
      const v = Math.hypot(h.x - old.x, h.y - old.y) / dt;
      old.speed += (clamp(v / 1.6) - old.speed) * (1 - Math.exp(-dt / 0.08));
      Object.assign(old, { x: h.x, y: h.y, t, open: h.open });
      this.host.input(this.event('move', h.slot, old));
    }
  }
  /** Gra od nowa to, co trwa: po zmianie brzmienia i na początku pętli. */
  renote() {
    for (const [slot, n] of [...this.notes]) {
      this.host.input(this.event('up', slot, n));
      const next = { ...n, id: 'a' + this.seq++ };
      this.notes.set(slot, next);
      this.host.input({ ...this.event('down', slot, next), prog: this.program(), follow: true });
    }
  }
  release() {
    for (const [slot, n] of this.notes) this.host.input(this.event('up', slot, n));
    this.notes.clear();
  }
  tick() {
    if (this.notes.size && this.host.now() - this.fed > STALL) this.release();
  }
}
