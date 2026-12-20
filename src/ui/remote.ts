import type { Gesture } from '../engine/types.ts';
import { clamp } from '../engine/util.ts';
import type { AppController } from './controller.ts';

// Obsługa pilota od telewizora i klawiatury. Na polu gry strzałki przesuwają punkt, a OK gra.
// Poza nim strzałki przenoszą zaznaczenie po przyciskach. Na telefonie włącza się po naciśnięciu strzałki.

export type Dir = 'left' | 'right' | 'up' | 'down';
const DIRS: Record<string, Dir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
/** Dłuższe przytrzymanie strzałki oznacza płynny ruch zamiast kroku o jedną nutę. */
const HOLD = 280;
/** Krótsze naciśnięcie OK zostawia nutę włączoną, bo wiele pilotów wysyła tylko jeden klawisz naraz. */
const TAP = 350;

/** Punkt sterowany pilotem. Wysyła takie same gesty jak palec. */
export class RemotePoint {
  x = 0.5;
  y = 0.6;
  on = false;
  private send: (g: Gesture) => void;
  private notes: () => readonly number[];
  private keys = new Map<Dir, number>();
  private goal = { x: 0.5, y: 0.6 };
  private latched = false;
  private swallow = false;
  private pressed = 0;
  private last = 0;
  private n = 0;
  private speed = 0;

  constructor(send: (g: Gesture) => void, notes: () => readonly number[]) {
    this.send = send;
    this.notes = notes;
  }
  private emit(type: Gesture['type']) {
    this.send({ type, id: 'k' + this.n, finger: 0, x: this.x, y: this.y, speed: this.speed, swirl: 0, press: 0 });
  }
  arrow(d: Dir, down: boolean, now: number) {
    if (!down) {
      const since = this.keys.get(d);
      if (since === undefined) return;
      this.keys.delete(d);
      // po płynnym ruchu punkt dojeżdża do najbliższej nuty
      if (now - since > HOLD && (d === 'left' || d === 'right')) this.goal.x = this.nearest(this.x);
      return;
    }
    if (this.keys.has(d)) return;
    this.keys.set(d, now);
    if (d === 'up' || d === 'down') this.goal.y = clamp(this.goal.y + (d === 'up' ? 0.1 : -0.1), 0.02, 0.98);
    else this.goal.x = this.step(this.goal.x, d === 'right' ? 1 : -1);
  }
  private step(x: number, dir: 1 | -1) {
    const list = this.notes();
    const next = dir > 0 ? list.find((v) => v > x + 0.004) : [...list].reverse().find((v) => v < x - 0.004);
    return next ?? x;
  }
  private nearest(x: number) {
    return this.notes().reduce((a, v) => (Math.abs(v - x) < Math.abs(a - x) ? v : a), Infinity) || x;
  }
  ok(down: boolean, now: number) {
    if (down) {
      if (this.on) {
        this.swallow = true;
        return this.stop();
      }
      this.on = true;
      this.latched = false;
      this.pressed = now;
      this.n++;
      this.emit('down');
    } else if (this.swallow) this.swallow = false;
    else if (this.on && !this.latched) {
      if (now - this.pressed > TAP) this.stop();
      else this.latched = true;
    }
  }
  stop() {
    if (!this.on) return;
    this.on = this.latched = false;
    this.speed = 0;
    this.emit('up');
  }
  /** Puszcza strzałki: po otwarciu menu nie przyjdzie już ich „keyup”. */
  rest() {
    this.keys.clear();
    this.swallow = false;
  }
  tick(now: number) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    for (const [d, since] of this.keys) {
      const t = now - since - HOLD;
      if (t < 0) continue;
      const v = (0.16 + 0.5 * clamp(t / 800)) * dt * (d === 'left' || d === 'down' ? -1 : 1);
      if (d === 'up' || d === 'down') this.goal.y = clamp(this.goal.y + v * 1.3, 0.02, 0.98);
      else this.goal.x = clamp(this.goal.x + v, 0.02, 0.98);
    }
    const dx = this.goal.x - this.x;
    const dy = this.goal.y - this.y;
    if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) {
      if (this.on && this.speed > 0.01) {
        this.speed *= 0.86;
        this.emit('move');
      }
      return;
    }
    const k = 1 - Math.exp(-dt / 0.03);
    const far = Math.hypot(dx, dy) > 5e-4;
    this.x = far ? this.x + dx * k : this.goal.x;
    this.y = far ? this.y + dy * k : this.goal.y;
    this.speed += (clamp(Math.hypot(dx, dy) * 3) - this.speed) * 0.2;
    if (this.on) this.emit('move');
  }
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
/** Jak dobrze `b` leży w kierunku `d` od `a`. Mniej = lepiej, Infinity = w ogóle nie w tę stronę. */
export function score(a: Box, b: Box, d: Dir) {
  const flat = d === 'left' || d === 'right';
  const ahead = { left: a.left - b.right, right: b.left - a.right, up: a.top - b.bottom, down: b.top - a.bottom }[d];
  const size = flat ? Math.min(a.right - a.left, b.right - b.left) : Math.min(a.bottom - a.top, b.bottom - b.top);
  if (ahead < -size * 0.5) return Infinity;
  const off = flat ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
  const skew = flat
    ? Math.abs((a.top + a.bottom - b.top - b.bottom) / 2)
    : Math.abs((a.left + a.right - b.left - b.right) / 2);
  return Math.max(0, ahead) + off * (flat ? 8 : 0.5) + skew * 0.1;
}

const FOCUS = 'button,input:not([type=file]),a[href],[tabindex="0"],audio,video,label.btn';
const SCROLL = '#body,.scroll,#nav,.line,#tabs,.card footer';

export class Remote {
  readonly point: RemotePoint;
  private app: AppController;
  private scope: Element[] = [];
  private page = '';
  private waiting = false;

  constructor(app: AppController) {
    this.app = app;
    this.point = new RemotePoint(
      (g) => app.gestures.emit('gesture', g),
      () => app.core.mapping.guides(app.settings.prog).map((g) => g.x)
    );
    addEventListener('keydown', (e) => this.key(e, true), true);
    addEventListener('keyup', (e) => this.key(e, false), true);
    addEventListener('blur', () => this.quiet());
    addEventListener('pointerdown', (e) => e.isTrusted && this.use(false), true);
    // React nanosi zmiany po zdarzeniu, więc zaznaczenie ustawiamy dopiero po narysowaniu strony
    app.on('change', () => {
      if (!app.keys || this.waiting) return;
      this.waiting = true;
      requestAnimationFrame(() =>
        setTimeout(() => {
          this.waiting = false;
          this.refresh();
        })
      );
    });
  }
  quiet() {
    this.point.stop();
    this.point.rest();
  }
  /** Włącza obsługę klawiszy albo, po dotknięciu ekranu, ją wyłącza. */
  use(on: boolean) {
    if (this.app.keys === on) return;
    if (!on) this.quiet();
    this.app.setKeys(on);
    document.body.classList.toggle('keys', on);
    if (on) this.refresh();
  }
  /** Czy strzałki i OK należą teraz do pola gry. */
  get playing() {
    const a = this.app;
    return a.started && !a.bars && !a.open && !a.nav && !a.zoneEdit && !document.querySelector('.veil');
  }
  private areas(): Element[] {
    const a = this.app;
    const $ = (s: string) => [...document.querySelectorAll(s)];
    if (!a.started) return $('#welcome');
    const veil = $('.veil').pop();
    if (veil) return [veil];
    if (a.nav) return $('#nav');
    if (a.zoneEdit) return $('#zoneedit');
    if (a.open) return $(a.full ? '#panel,#deck' : '#panel,#deck,#top,#dock');
    return a.bars ? $('#top,#dock,#deck,#tutor') : [];
  }
  private list(): HTMLElement[] {
    return this.areas()
      .flatMap((x) => [...x.querySelectorAll<HTMLElement>(FOCUS)])
      .filter((e) => {
        if ((e as HTMLButtonElement).disabled || e.id === 'grip' || e.classList.contains('val') || e.closest('[inert]'))
          return false;
        const r = e.getBoundingClientRect();
        return r.width > 2 && r.height > 2;
      });
  }
  /** Po zmianie ekranu zaznaczenie przechodzi na jego najważniejszy element. */
  refresh() {
    const { app } = this;
    if (!app.keys) return;
    const now = document.activeElement as HTMLElement | null;
    const areas = this.areas();
    const same = areas.length === this.scope.length && areas.every((x, i) => x === this.scope[i]);
    const page = app.tab + app.step + (app.view?.id ?? '');
    const turned = app.open && page !== this.page && !now?.closest('#tabs,.steps');
    this.page = page;
    this.scope = areas;
    if (this.playing) {
      if (now && now !== document.body) now.blur();
      return;
    }
    this.point.rest();
    if (same && !turned && now && areas.some((x) => x.contains(now))) return;
    const list = this.list();
    const pick = (s: string) => list.find((e) => e.matches(s));
    this.focus(
      pick('#play') ??
        pick('.veil [aria-selected=true]') ??
        pick('.veil .scroll *') ??
        pick('#nav .tiles button') ??
        pick('#tabs [aria-selected=true]') ??
        pick('#body *') ??
        pick('#tutor .on') ??
        pick('#dock #sound') ??
        list[0]
    );
  }
  private focus(e?: HTMLElement) {
    if (!e) return;
    e.focus({ preventScroll: true });
    e.scrollIntoView({ block: e.closest('#body,.scroll,#nav') ? 'center' : 'nearest', inline: 'center' });
  }
  move(d: Dir) {
    const now = document.activeElement as HTMLElement | null;
    const list = this.list();
    if (!now || !list.includes(now)) return this.refreshHard();
    const a = now.getBoundingClientRect();
    const home = now.closest(SCROLL);
    const rank = (from: HTMLElement[]) => {
      let best: HTMLElement | undefined;
      let min = Infinity;
      for (const e of from) {
        if (e === now) continue;
        // ⓘ jest tylko po drodze w bok, żeby nie zatrzymywać przewijania listy
        if (e.classList.contains('info') && (d === 'up' || d === 'down')) continue;
        const b = e.getBoundingClientRect();
        const box = e.closest(SCROLL);
        if (box && box !== home) {
          const s = box.getBoundingClientRect();
          if (b.bottom < s.top + 4 || b.top > s.bottom - 4) continue;
        }
        const v = score(a, b, d);
        if (v < min) {
          min = v;
          best = e;
        }
      }
      return best;
    };
    let next = (home && rank(list.filter((e) => home.contains(e)))) ?? rank(list);
    // wejście na rząd zakładek zawsze trafia w otwartą
    const tabs = next?.closest('#tabs');
    if (tabs && tabs !== home) next = tabs.querySelector<HTMLElement>('[aria-selected=true]') ?? next;
    if (next) this.focus(next);
    else if (d === 'up' || d === 'down') home?.scrollBy({ top: d === 'up' ? -120 : 120 });
  }
  private refreshHard() {
    this.scope = [];
    this.refresh();
  }
  /** Suwak: jeden krok strzałki to 1/40 zakresu. */
  private slide(e: HTMLInputElement, dir: number) {
    const min = Number(e.min);
    const max = Number(e.max);
    const v = clamp(Number(e.value) + (dir * (max - min)) / 40, min, max);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(e, String(Math.round(v)));
    e.dispatchEvent(new Event('input', { bubbles: true }));
  }
  private key(e: KeyboardEvent, down: boolean) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const { app } = this;
    const d = DIRS[e.key];
    const ok = e.key === 'Enter';
    const el = document.activeElement as HTMLInputElement | null;
    const typing = !!el?.matches('input[type=text],input[type=search]');
    if (down && !e.repeat && !typing && this.shortcut(e.key)) return e.preventDefault();
    if (!d && !ok) return;
    if (down && !app.keys) {
      // Enter w formularzu na telefonie to zwykłe zatwierdzenie, a nie pilot
      if (ok) return;
      this.use(true);
      if (!this.playing) return e.preventDefault();
    }
    if (!app.keys) return;
    if (this.playing) {
      e.preventDefault();
      if (d) this.point.arrow(d, down, performance.now());
      else if (!e.repeat) this.point.ok(down, performance.now());
      return;
    }
    if (!d) {
      if (down && e.repeat) e.preventDefault();
      return;
    }
    const flat = d === 'left' || d === 'right';
    if (typing && flat) return;
    if (flat && el?.matches('[role=slider]')) return;
    e.preventDefault();
    if (flat && el?.type === 'range') {
      if (down) this.slide(el, d === 'left' ? -1 : 1);
      return;
    }
    if (down) this.move(d);
  }
  private shortcut(key: string) {
    const { app } = this;
    if (key === 'Escape') app.back();
    else if (!app.started) return false;
    else if (key === 'MediaPlayPause') app.loop();
    else if (key === 'MediaRecord') void app.record();
    else if (key === 'ChannelUp' || key === 'MediaTrackNext') app.nextSound(1);
    else if (key === 'ChannelDown' || key === 'MediaTrackPrevious') app.nextSound(-1);
    else return false;
    return true;
  }
}
