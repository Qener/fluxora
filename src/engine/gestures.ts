import type { Gesture } from './types.ts';
import { clamp, Emitter } from './util.ts';
// Gesture Engine: zdarzenia wskaźnika -> znormalizowane gesty {id, x, y (1 = góra), speed, swirl, press}.

interface Finger extends Omit<Gesture, 'type'> {
  vx: number;
  vy: number;
  t: number;
  t0: number;
  grab?: boolean;
}

export class GestureEngine extends Emitter<{ gesture: Gesture }> {
  private el: HTMLElement;
  private act = new Map<number, Finger>();
  private held = new Map<string, Finger>();
  private n = 0;
  private prs: number | null = null;
  private hasP = false;
  hold = false;
  /** Nuta gra do następnego dotknięcia ekranu. */
  latch = false;
  /** Dotknięcia, które tylko wyłączyły nutę: ich ruch nic nie gra. */
  private dead = new Set<number>();

  constructor(el: HTMLElement) {
    super();
    this.el = el;
    this.act = new Map();
    this.held = new Map();
    this.n = 0;
    this.hold = false;
    this.prs = null;
    el.addEventListener('pointerdown', (e: PointerEvent) => this.down(e));
    el.addEventListener('pointermove', (e: PointerEvent) => this.move(e));
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      el.addEventListener(k, (e: PointerEvent) => this.up(e));
    el.addEventListener('contextmenu', (e: PointerEvent) => e.preventDefault());
    el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }
  /** Najniższy wolny numer palca, aby warstwy przypisane do palców nie zmieniały się w trakcie gry. */
  private lane() {
    const used = new Set([...this.act.values(), ...this.held.values()].map((g) => g.finger));
    let i = 0;
    while (used.has(i)) i++;
    return i;
  }
  pos(e: PointerEvent) {
    const r = this.el.getBoundingClientRect();
    return {
      x: clamp((e.clientX - r.left) / r.width),
      y: clamp(1 - (e.clientY - r.top) / r.height),
      asp: r.width / r.height
    };
  }
  press(e: PointerEvent) {
    // nacisk liczy się dopiero, gdy urządzenie faktycznie go zmienia
    if (e.pointerType === 'mouse' || !e.pressure) return 0;
    if (this.prs === null) this.prs = e.pressure;
    else if (Math.abs(e.pressure - this.prs) > 0.02) this.hasP = true;
    return this.hasP ? e.pressure : 0;
  }
  down(e: PointerEvent) {
    if (e.button > 0) return;
    e.preventDefault();
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {}
    const p = this.pos(e);
    if (this.latch) {
      // drugie dotknięcie wyłącza grającą nutę; dotknięcie w innym miejscu od razu gra następną
      if (this.held.size) {
        const near = [...this.held.values()].some((h) => Math.hypot((h.x - p.x) * p.asp, h.y - p.y) < 0.07);
        this.releaseHeld();
        if (near) return void this.dead.add(e.pointerId);
      }
    } else
      for (const [id, h] of this.held)
        if (Math.hypot((h.x - p.x) * p.asp, h.y - p.y) < 0.07) {
          this.held.delete(id);
          h.grab = true;
          h.t0 = h.t = e.timeStamp;
          this.act.set(e.pointerId, h);
          return;
        }
    const g = {
      id: 'g' + this.n++,
      finger: this.lane(),
      ...p,
      speed: 0,
      swirl: 0,
      press: this.press(e),
      vx: 0,
      vy: 0,
      t: e.timeStamp,
      t0: e.timeStamp
    };
    this.act.set(e.pointerId, g);
    this.emit('gesture', { type: 'down', ...this.out(g) });
  }
  move(e: PointerEvent) {
    const g = this.act.get(e.pointerId);
    if (!g) return;
    const p = this.pos(e),
      dt = Math.max(0.004, (e.timeStamp - g.t) / 1000),
      vx = ((p.x - g.x) * p.asp) / dt,
      vy = (p.y - g.y) / dt,
      v = Math.hypot(vx, vy),
      k = 1 - Math.exp(-dt / 0.05);
    const turn = (g.vx * vy - g.vy * vx) / (Math.hypot(g.vx, g.vy) * v + 1e-4); // sinus kąta skrętu
    if (Math.hypot(p.x - g.x, p.y - g.y) > 0.004) g.grab = false;
    g.swirl += (clamp(Math.abs(turn) * 3) * clamp(v * 1.5) - g.swirl) * k * 0.6;
    g.speed += (clamp(v / 1.6) - g.speed) * k;
    g.vx += (vx - g.vx) * k;
    g.vy += (vy - g.vy) * k;
    g.x = p.x;
    g.y = p.y;
    g.press = this.press(e);
    g.t = e.timeStamp;
    this.emit('gesture', { type: 'move', ...this.out(g) });
  }
  up(e: PointerEvent) {
    if (this.dead.delete(e.pointerId)) return;
    const g = this.act.get(e.pointerId);
    if (!g) return;
    this.act.delete(e.pointerId);
    if (this.latch || ((this.hold || e.shiftKey) && !g.grab)) {
      this.held.set(g.id, g);
      g.speed = g.swirl = 0;
      this.emit('gesture', { type: 'move', ...this.out(g) });
      return;
    }
    this.emit('gesture', { type: 'up', ...this.out(g) });
  }
  out(g: Finger) {
    return { id: g.id, finger: g.finger, x: g.x, y: g.y, speed: g.speed, swirl: g.swirl, press: g.press };
  }
  tick(now: number) {
    // palec stoi: dynamika łagodnie opada, choć przeglądarka nie wysyła zdarzeń
    for (const g of this.act.values())
      if (now - g.t > 45 && (g.speed > 0.01 || g.swirl > 0.01)) {
        g.speed *= 0.86;
        g.swirl *= 0.88;
        g.vx *= 0.8;
        g.vy *= 0.8;
        this.emit('gesture', { type: 'move', ...this.out(g) });
      }
  }
  releaseHeld() {
    for (const g of this.held.values()) this.emit('gesture', { type: 'up', ...this.out(g) });
    this.held.clear();
  }
  releaseAll() {
    for (const g of this.act.values()) this.emit('gesture', { type: 'up', ...this.out(g) });
    this.act.clear();
    this.releaseHeld();
  }
}
