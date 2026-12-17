import type { Fx, GesturePoint, Levels, Mapped, Program, Quality, QualitySetting, Rgb, Vis } from './types.ts';
import { clamp, lerp, hexRgb, rnd } from './util.ts';
import { perfOf } from './sound.ts';
import { SH, N_SPLAT } from './shaders.ts';
// Visual Engine: symulacja płynu (WebGL2) sterowana tymi samymi parametrami co głosy.
// Nie wie nic o Web Audio: dostaje dotyki, poziomy pasm i programy.

/** nano: najstarsze telefony i słabe telewizory, bez fal i cząsteczek. */
export const QUALITY = {
  nano: { sim: 48, dye: 192, iter: 4, part: 4, scale: 0.32, bloom: 2 },
  mini: { sim: 72, dye: 256, iter: 7, part: 32, scale: 0.42, bloom: 3 },
  low: { sim: 96, dye: 384, iter: 10, part: 48, scale: 0.6, bloom: 4 },
  medium: { sim: 128, dye: 560, iter: 18, part: 80, scale: 0.85, bloom: 5 },
  high: { sim: 176, dye: 800, iter: 22, part: 120, scale: 1.1, bloom: 5 },
  ultra: { sim: 256, dye: 1100, iter: 24, part: 190, scale: 1.6, bloom: 6 }
};
const ORDER: Quality[] = ['nano', 'mini', 'low', 'medium', 'high', 'ultra'];

interface Tex {
  t: WebGLTexture;
  b: WebGLFramebuffer;
  w: number;
  h: number;
}
interface Dbl {
  a: Tex;
  b: Tex;
  swap(): void;
}
interface GlProgram {
  p: WebGLProgram;
  u: Record<string, { l: WebGLUniformLocation | null; t: number }>;
}
interface TexOptions {
  near?: boolean;
  f32?: boolean;
  data?: Float32Array;
}
type Uniforms = Record<string, number | number[] | Float32Array | Tex>;
interface Touch {
  x: number;
  y: number;
  px: number;
  py: number;
  m: Mapped;
  pr: Program;
  pal: Rgb[];
  env: number;
  on: boolean;
  hit: number;
  ph: number;
  et: number;
}
interface EchoBlob {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  c: Rgb;
  a: number;
  r: number;
}
interface Emission {
  x: number;
  y: number;
  px: number;
  py: number;
  fx: number;
  fy: number;
  r: number;
  c: Rgb;
  a: number;
  spin: number;
  pull: number;
  wave: number;
  amp: number;
  one?: number;
}

export class VisualEngine {
  cv: HTMLCanvasElement;
  touches = new Map<string, Touch>();
  on = true;
  locked = false;
  frozen = false;
  q: Quality;
  private ok = false;
  private gl!: WebGL2RenderingContext;
  private c2?: CanvasRenderingContext2D;
  private echoes: EchoBlob[] = [];
  private lv: Levels = { rms: 0, low: 0, mid: 0, high: 0 };
  private T = 0;
  private fade = 0;
  private auto = true;
  private slow = 0;
  private avg = 14;
  private f32 = false;
  private lost = false;
  private size: string | null = null;
  private lastT = 0;
  private dt = 0;
  private wt = 0;
  private A = 1;
  private bpm = 100;
  private P: Record<string, GlProgram> = {};
  private vao!: WebGLVertexArrayObject;
  private empty!: WebGLVertexArrayObject;
  private v!: Vis;
  private fx!: Fx;
  private pal!: Rgb[];
  private bg!: Rgb;
  private vel!: Dbl;
  private prs!: Dbl;
  private wav!: Dbl;
  private par!: Dbl;
  private dye!: Dbl;
  private dv!: Tex;
  private cr!: Tex;
  private scn!: Tex;
  private blm: Tex[] = [];

  constructor(canvas: HTMLCanvasElement, small: boolean) {
    this.cv = canvas;
    this.touches = new Map();
    this.echoes = [];
    this.lv = { rms: 0, low: 0, mid: 0, high: 0 };
    this.T = 0;
    this.fade = 0;
    this.auto = true;
    this.q = small ? 'medium' : 'high';
    this.slow = 0;
    this.avg = 14;
    this.on = true;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance'
    });
    if (gl) this.gl = gl;
    if (gl) {
      this.f32 = !!gl.getExtension('EXT_color_buffer_float');
      gl.getExtension('EXT_color_buffer_half_float');
      try {
        this.init();
        this.ok = true;
      } catch (e) {
        console.warn('WebGL:', (e as Error).message);
        this.ok = false;
      }
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.lost = true;
      });
      canvas.addEventListener('webglcontextrestored', () => {
        this.init();
        this.size = null;
        this.lost = false;
      });
    }
    if (!this.ok) {
      if (gl) {
        this.cv = canvas.cloneNode() as HTMLCanvasElement;
        canvas.replaceWith(this.cv);
      }
      this.c2 = this.cv.getContext('2d') ?? undefined;
    }
  }
  /** Nazwa układu graficznego, do zakładki Telefon. */
  get renderer() {
    if (!this.ok) return 'tryb uproszczony (brak WebGL2)';
    const x = this.gl.getExtension('WEBGL_debug_renderer_info');
    return String(this.gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : this.gl.RENDERER));
  }
  init() {
    const gl = this.gl,
      mk = (t: number, s: string) => {
        const x = gl.createShader(t)!;
        gl.shaderSource(x, s);
        gl.compileShader(x);
        if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x) || '');
        return x;
      };
    const prog = (vs: string, fs: string) => {
      const p = gl.createProgram();
      gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(p, 0, 'p');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) || '');
      const u: GlProgram['u'] = {};
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--; ) {
        const a = gl.getActiveUniform(p, i)!;
        u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, a.name), t: a.type };
      }
      return { p, u };
    };
    this.P = {};
    for (const k in SH) if (!['vert', 'partV', 'partF'].includes(k)) this.P[k] = prog(SH.vert, SH[k]);
    this.P.part = prog(SH.partV, SH.partF);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.empty = gl.createVertexArray();
    this.free(this.tex(4, 4));
  }
  tex(w: number, h: number, o: TexOptions = {}): Tex {
    const gl = this.gl,
      t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    const f = o.near ? gl.NEAREST : gl.LINEAR;
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, f],
      [gl.TEXTURE_MAG_FILTER, f],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (o.f32) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, o.data || null);
    else
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, o.data ? gl.FLOAT : gl.HALF_FLOAT, o.data || null);
    const b = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, b);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('brak renderowania do tekstur float');
    if (!o.data) {
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    return { t, b, w, h };
  }
  dbl(w: number, h: number, o?: TexOptions): Dbl {
    return {
      a: this.tex(w, h, o),
      b: this.tex(w, h, o),
      swap() {
        [this.a, this.b] = [this.b, this.a];
      }
    };
  }
  free(x: Tex | Dbl | undefined) {
    if (!x) return;
    for (const k of 'swap' in x ? [x.a, x.b] : [x]) {
      this.gl.deleteTexture(k.t);
      this.gl.deleteFramebuffer(k.b);
    }
  }
  /** Rozmiar czytany co klatkę zmuszałby przeglądarkę do przeliczania układu strony. */
  private rect = { width: 0, height: 0 };
  private measured = -9;
  resize() {
    if (this.T - this.measured > 1 || !this.rect.width) {
      const { width, height } = this.cv.getBoundingClientRect();
      this.rect = { width, height };
      this.measured = this.T;
    }
    const r = this.rect;
    if (r.width < 2 || r.height < 2) return false;
    const Q = QUALITY[this.q],
      key = r.width + 'x' + r.height + this.q;
    if (key === this.size || (this.locked && this.size)) return true; // podczas filmowania rozmiar kadru jest stały
    this.size = key;
    const A = (this.A = r.width / r.height),
      s = Math.min(window.devicePixelRatio || 1, 2) * Q.scale,
      mx = Math.min(1, 2200 / (Math.max(r.width, r.height) * s));
    this.cv.width = Math.round((r.width * s * mx) / 2) * 2;
    this.cv.height = Math.round((r.height * s * mx) / 2) * 2;
    if (!this.ok) return true;
    const dim = (n: number) => (A > 1 ? [Math.round(n * A), n] : [n, Math.round(n / A)]),
      [w, h] = dim(Q.sim),
      [dw, dh] = dim(Math.min(Q.dye, (Math.min(this.cv.width, this.cv.height) * 1.1) | 0)),
      old = this.dye;
    for (const k of [this.vel, this.prs, this.wav, this.par, this.dv, this.cr, this.scn]) this.free(k);
    (this.blm || []).forEach((b) => this.free(b));
    this.vel = this.dbl(w, h);
    this.prs = this.dbl(w, h);
    this.wav = this.dbl(w, h);
    this.dv = this.tex(w, h);
    this.cr = this.tex(w, h);
    this.dye = this.dbl(dw, dh);
    if (old) {
      this.pass('copy', this.dye.a, { s: old.a });
      this.free(old);
    }
    this.scn = this.tex(this.cv.width, this.cv.height);
    this.blm = [];
    let bw = this.cv.width,
      bh = this.cv.height;
    for (let i = 0; i < Q.bloom; i++) {
      bw = Math.max(4, bw >> 1);
      bh = Math.max(4, bh >> 1);
      this.blm.push(this.tex(bw, bh));
    }
    const n = Q.part,
      d = new Float32Array(n * n * 4);
    for (let i = 0; i < n * n; i++) d.set([rnd(), rnd(), -rnd(), rnd()], i * 4);
    this.par = this.dbl(n, n, { near: true, f32: this.f32, data: d });
    return true;
  }
  pass(name: string, dst: Tex | null, u: Uniforms = {}, blend?: boolean) {
    const gl = this.gl,
      { p, u: U } = this.P[name];
    gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.b : null);
    const w = dst ? dst.w : this.cv.width,
      h = dst ? dst.h : this.cv.height;
    gl.viewport(0, 0, w, h);
    this.uni(U, { px: [1 / w, 1 / h], dt: this.dt, uA: this.A, T: this.T, ...u });
    if (blend) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
    }
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (blend) gl.disable(gl.BLEND);
  }
  uni(U: GlProgram['u'], u: Uniforms) {
    const gl = this.gl;
    let n = 0;
    for (const k in u) {
      const x = U[k],
        v = u[k];
      if (!x) continue;
      if (typeof v === 'object' && 't' in v) {
        gl.activeTexture(gl.TEXTURE0 + n);
        gl.bindTexture(gl.TEXTURE_2D, v.t);
        gl.uniform1i(x.l, n++);
      } else if (x.t === gl.INT) gl.uniform1i(x.l, v as number);
      else if (typeof v === 'number') gl.uniform1f(x.l, v);
      else if (x.t === gl.FLOAT) gl.uniform1fv(x.l, v);
      else if (x.t === gl.FLOAT_VEC2) gl.uniform2fv(x.l, v);
      else if (x.t === gl.FLOAT_VEC3) gl.uniform3fv(x.l, v);
      else gl.uniform4fv(x.l, v);
    }
  }
  setVis(v: Vis, fx: Fx) {
    this.v = { ...v };
    this.fx = fx;
    this.pal = v.pal.map(hexRgb);
    this.bg = hexRgb(v.bg);
  }

  // --- wejście z FluxoraCore ---
  color(t: number, pal?: Rgb[]) {
    const p = pal || this.pal,
      x = clamp(t) * (p.length - 1),
      i = Math.min(p.length - 2, Math.floor(x)),
      f = x - i;
    const c = p[i].map((c: number, k: number) => lerp(c, p[i + 1][k], f)),
      lo = Math.min(...c) * 0.5,
      hi = Math.max(...c);
    return c.map((k: number) => ((k - lo) * hi) / (hi - lo + 1e-4));
  } // nasycenie: mieszanka dwóch neonów nie szarzeje
  down(id: string, g: GesturePoint, m: Mapped, pr: Program) {
    this.idle = 0;
    this.touches.set(id, {
      x: g.x,
      y: g.y,
      px: g.x,
      py: g.y,
      m,
      pr,
      pal: pr.pal.map(hexRgb),
      env: 0,
      on: true,
      hit: perfOf(pr).gate ? 0 : 1,
      ph: 0,
      et: 0
    });
  }
  move(id: string, g: GesturePoint, m: Mapped) {
    const t = this.touches.get(id);
    if (t) {
      t.x = g.x;
      t.y = g.y;
      t.m = m;
    }
  }
  up(id: string) {
    const t = this.touches.get(id);
    if (t) {
      t.on = false;
      this.touches.delete(id);
      this.touches.set(id + '~' + this.T.toFixed(3), t);
    }
  }
  pulse(id: string, acc = 1) {
    const t = this.touches.get(id);
    if (t) {
      t.hit = acc;
    }
  }

  // Gesty -> plamy barwnika, siły i źródła fal.
  emitters(dt: number) {
    const v = this.v,
      out: Emission[] = [],
      fx = this.fx,
      gate = (t: Touch) => perfOf(t.pr).gate;
    for (const [id, t] of this.touches) {
      const p = t.pr.patch,
        target = t.on ? (gate(t) ? 0.35 : 1) : 0,
        tc = t.on
          ? Math.max(0.03, Math.min(1.5, p.a + perfOf(t.pr).att) * 0.5)
          : Math.max(0.08, (p.r + perfOf(t.pr).rel) / 3);
      t.env += (target - t.env) * (1 - Math.exp(-dt / tc));
      t.hit *= Math.exp(-dt / (gate(t) ? 0.09 : 0.16));
      if (!t.on && t.env < 0.02 && t.hit < 0.03) {
        this.touches.delete(id);
        continue;
      }
      const amp = (t.env * (0.25 + 0.75 * t.m.amp) + t.hit * 1.2) * (0.75 + 0.5 * this.lv.rms),
        c = this.color(
          t.m.tone + (t.m.tint ?? 0) + 0.16 * Math.sin(this.T * 2.1 + t.m.midi) + 0.1 * Math.sin(this.T * 5.3),
          t.pal
        ),
        w = 0.25 + t.m.bright * 0.35,
        col = c.map((k: number) => lerp(k, 1, clamp(t.m.bright - 0.6) * 0.35));
      const dx = (t.x - t.px) * this.A,
        dy = t.y - t.py,
        vx = dx / dt,
        vy = dy / dt,
        low = clamp((84 - t.m.midi) / 60); // niskie tony = większe plamy
      const wp = lerp(0.36, 0.07, low);
      t.ph += wp * 120 * dt;
      out.push({
        x: t.x,
        y: t.y,
        px: t.px,
        py: t.py,
        fx: vx * v.flow * 0.45,
        fy: vy * v.flow * 0.45,
        r: 0.0155 * v.size ** 0.8 * (0.6 + low * 0.9) * (1 + t.hit * 0.9),
        c: col,
        a: amp * w * 1.1,
        spin: (v.spin * (0.4 + t.m.sw * 2.5) + t.m.vib * 0.004) * amp,
        pull: v.pull * amp - t.hit * 0.55,
        wave: Math.sin(t.ph) * amp * 0.22 + t.hit * 0.12,
        amp
      });
      // echo i delay: powtórzenia gestu wracają na ekran w tym samym czasie co w dźwięku
      t.et += dt;
      const spd = Math.hypot(vx, vy);
      if (t.hit > 0.8 || (spd > 0.12 && t.et > 0.07)) {
        t.et = 0;
        const big = t.hit > 0.8 ? 1 : 0.35;
        const q = (time: number, mix: number, fb: number, side: number) => {
          if (mix > 0.04)
            for (let k = 1, a = mix; k <= 5 && a > 0.06; k++, a *= fb)
              this.echoes.push({
                t: this.T + time * k,
                x: t.x + (side ? (k % 2 ? -1 : 1) * 0.05 * k : 0),
                y: t.y + (side ? 0 : 0.012 * k),
                vx: vx * a * 0.25,
                vy: vy * a * 0.25,
                c: col,
                a: a * big * amp * 0.55,
                r: 0.03 * v.size
              });
        };
        if (this.echoes.length < 160) {
          q((fx.delDiv * 60) / this.bpm, fx.delay, fx.delFb, 1);
          q(fx.echoT, fx.echo, fx.echoFb, 0);
        }
      }
      t.px = t.x;
      t.py = t.y;
    }
    this.echoes = this.echoes.filter((e) => {
      if (e.t > this.T) return true;
      out.push({
        x: e.x,
        y: e.y,
        px: e.x,
        py: e.y,
        fx: e.vx,
        fy: e.vy,
        r: e.r,
        c: e.c,
        a: e.a * 1.5,
        spin: 0,
        pull: -0.4 * e.a,
        wave: e.a * 0.5,
        amp: e.a,
        one: 1
      });
      return false;
    });
    if (v.sym > 1 && out.length) {
      // kalejdoskop powstaje z sił, więc oryginał zostaje pod palcem
      const base = out.slice(0, 4),
        n = v.sym,
        A = this.A;
      for (const e of base)
        for (let i = 1; i < n; i++) {
          const th = (i * 2 * Math.PI) / n,
            co = Math.cos(th),
            si = Math.sin(th),
            R = (x: number, y: number) => [
              ((x - 0.5) * A * co - (y - 0.5) * si) / A + 0.5,
              (x - 0.5) * A * si + (y - 0.5) * co + 0.5
            ],
            a = R(e.x, e.y),
            b = R(e.px, e.py);
          if (a[0] < -0.1 || a[0] > 1.1 || a[1] < -0.1 || a[1] > 1.1) continue;
          out.push({
            ...e,
            x: a[0],
            y: a[1],
            px: b[0],
            py: b[1],
            fx: e.fx * co - e.fy * si,
            fy: e.fx * si + e.fy * co,
            a: e.a * 0.7,
            wave: e.wave * 0.4
          });
        }
    }
    return out.slice(0, N_SPLAT * 3);
  }
  /** Najkrótszy odstęp klatek w ms: 0 = pełne odświeżanie ekranu. */
  gap = 0;
  /** Wołane, gdy jakość automatyczna musiała zejść niżej. */
  onSlow?: () => void;
  private faults = 0;
  // stałe bufory: bez nowych tablic w każdej klatce odśmiecanie pamięci nie szarpie obrazem
  private buf = [new Float32Array(64), new Float32Array(64), new Float32Array(64)];
  private buf16 = new Float32Array(16);
  /** Pole gry zasłania pełna strona menu: nie ma czego rysować. */
  covered = false;
  /** Od ilu sekund nic nie gra i nikt nie dotyka ekranu. */
  private idle = 0;
  /** Bieżący odstęp klatek. W bezruchu słabszy sprzęt odpoczywa, a pierwszy gest od razu przywraca pełne tempo. */
  get pace() {
    return this.gap && this.idle > 5 ? Math.max(this.gap, 80) : this.gap;
  }
  frame(now: number, levels: Levels | null, bpm: number) {
    if (this.covered && !this.locked) return;
    const { pace } = this;
    if (pace && now - this.lastT < pace - 3) return;
    try {
      this.paint(now, levels, bpm);
    } catch (e) {
      // błąd sterownika grafiki nie może zatrzymać dźwięku
      console.warn('obraz:', e);
      if (++this.faults > 3) this.ok = this.on = false;
    }
  }
  private paint(now: number, levels: Levels | null, bpm: number) {
    const raw = Math.min(0.1, (now - (this.lastT || now)) / 1000);
    this.lastT = now;
    if (this.frozen || !this.on || this.lost || !this.v || !raw || !this.resize()) return;
    const dt = (this.dt = Math.min(raw, 1 / 28));
    this.T += raw;
    this.bpm = bpm;
    this.fade = Math.min(1, this.fade + raw * 1.2);
    for (const k of ['rms', 'low', 'mid', 'high'] as const)
      this.lv[k] += ((levels ? levels[k] : 0) - this.lv[k]) * 0.35;
    const E = this.emitters(dt);
    const still = !E.length && !this.echoes.length && this.lv.rms < 0.02;
    if (!still) this.idle = 0;
    else this.idle += raw;
    if (this.pace === this.gap) this.adapt(raw * 1000);
    if (this.c2) return this.draw2d(E, dt);
    if (!this.ok) return;
    const v = this.v,
      gl = this.gl,
      Q = QUALITY[this.q],
      L = this.lv,
      { vel, prs, dye, wav, par, dv, cr, scn, blm } = this;
    const tail = 1 + this.fx.rev * this.fx.revT * 0.12; // pogłos wydłuża życie smug

    for (let i = 0; i < E.length; i += N_SPLAT) {
      const b = E.slice(i, i + N_SPLAT),
        P = this.buf[0].fill(0),
        F = this.buf[1].fill(0),
        C = this.buf[2].fill(0),
        R = this.buf16.fill(0);
      b.forEach((e, j) => {
        P.set([e.x, e.y, e.px, e.py], j * 4);
        F.set([e.fx, e.fy, e.spin * dt * 9, e.pull * dt * 9], j * 4);
        R[j] = e.r * 1.7;
        const go = Math.hypot((e.x - e.px) * this.A, e.y - e.py) / e.r,
          a = e.a * (e.one ? 1 : dt * 5 + Math.min(1, go) * 0.75);
        C.set([...e.c.map((k: number) => k * a), e.r], j * 4);
      });
      this.pass('splatV', vel.b, { s: vel.a, n: b.length, P, F, R });
      vel.swap();
      this.pass('splatD', dye.b, { s: dye.a, n: b.length, P, C });
      dye.swap();
    }
    this.pass('curl', cr, { u: vel.a });
    this.pass('force', vel.b, {
      u: vel.a,
      w: cr,
      d: dye.a,
      curl: v.curl * (1 + L.mid * 0.8),
      buoy: v.buoy,
      turb: 0.12 + v.curl * 0.012 * (0.4 + L.high)
    });
    vel.swap();
    this.pass('div', dv, { u: vel.a });
    for (let i = 0; i < Q.iter; i++) {
      this.pass('pres', prs.b, { s: prs.a, d: dv });
      prs.swap();
    }
    this.pass('grad', vel.b, { s: prs.a, u: vel.a });
    vel.swap();
    this.pass('advect', vel.b, { u: vel.a, s: vel.a, k: Math.exp(-dt / 1.1) });
    vel.swap();
    this.pass('advect', dye.b, { u: vel.a, s: dye.a, k: Math.exp(-dt / (v.life * 0.42 * tail)) });
    dye.swap();

    this.wt = Math.min(2, (this.wt || 0) + dt * 120);
    const WP = this.buf[0].fill(0),
      WA = this.buf16.fill(0),
      we = E.slice(0, 16);
    we.forEach((e, j) => {
      WP.set([e.x, e.y, 0, 0], j * 4);
      WA[j] = e.wave;
    });
    if (this.q === 'nano') this.wt = 0;
    while (this.wt >= 1) {
      this.wt--;
      this.pass('wave', wav.b, {
        s: wav.a,
        n: we.length,
        P: WP,
        A: WA,
        damp: lerp(0.975, 0.994, clamp((this.fx.rev * this.fx.revT) / 3))
      });
      wav.swap();
    }

    const dots = v.part > 0.02 && this.q !== 'nano';
    if (dots) {
      const b = E.slice(0, 16),
        P = this.buf[0].fill(0),
        C = this.buf[2].fill(0);
      b.forEach((e, j) => {
        P.set([e.x, e.y, e.px, e.py], j * 4);
        C.set([0, 0, 0, clamp(e.amp * v.part * 0.035)], j * 4);
      });
      this.pass('partU', par.b, {
        s: par.a,
        u: vel.a,
        w: wav.a,
        n: b.length,
        P,
        C,
        jit: 0.25 + L.high * 1.6,
        seed: (this.T * 1.37) % 7
      });
      par.swap();
    }

    this.pass('scene', scn, {
      d: dye.a,
      h: wav.a,
      u: vel.a,
      px: [1 / wav.a.w, 1 / wav.a.h],
      bg: this.bg,
      p1: this.pal[0],
      p2: this.pal[1],
      lv: [L.low, L.mid, L.high],
      wave: v.wave,
      disp: v.disp * (1 + L.rms),
      metal: v.metal,
      ink: v.ink,
      stars: v.stars,
      grid: v.grid
    });
    if (dots) {
      const { p, u } = this.P.part;
      gl.useProgram(p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, scn.b);
      gl.viewport(0, 0, scn.w, scn.h);
      this.uni(u, { s: par.a, d: dye.a, W: Q.part, size: scn.h * 0.0034 + 1, lv: L.rms * 0.9, gain: 0.9 });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(this.empty);
      gl.drawArrays(gl.POINTS, 0, Q.part * Q.part);
      gl.disable(gl.BLEND);
    }
    this.pass('pre', blm[0], { s: scn });
    for (let i = 1; i < blm.length; i++)
      this.pass('down', blm[i], { s: blm[i - 1], px: [1 / blm[i - 1].w, 1 / blm[i - 1].h] });
    for (let i = blm.length - 1; i > 0; i--)
      this.pass('up', blm[i - 1], { s: blm[i], px: [1 / blm[i].w, 1 / blm[i].h], k: 0.85 }, true);
    this.pass('final', null, {
      s: scn,
      b: blm[0],
      bloom: v.bloom * (0.22 + L.rms * 0.3 + this.fx.rev * 0.1),
      fade: this.fade
    });
  }
  adapt(ms: number) {
    // tryb "Auto": schodzi poziom niżej, gdy klatki trwają zbyt długo
    this.avg += (Math.min(ms, 80) - this.avg) * 0.04;
    if (!this.auto || this.locked) return;
    this.slow = this.avg > Math.max(21, this.gap * 1.35) ? this.slow + ms : 0;
    const i = ORDER.indexOf(this.q);
    if (this.slow > 1100 && this.q === 'mini' && this.gap < 30) {
      this.gap = 33;
      this.slow = 0;
      this.avg = 33;
      this.onSlow?.();
    } else if (this.slow > 1100 && i > 0) {
      this.q = ORDER[i - 1];
      this.onSlow?.();
      this.slow = 0;
      this.avg = 16;
    }
  }
  /** tier = moc telefonu (0–3); liczy się tylko przy jakości automatycznej. */
  quality(q: QualitySetting, small: boolean, tier = 3, floor = false) {
    this.auto = q === 'auto';
    this.q =
      q !== 'auto'
        ? q
        : tier > 2
          ? small
            ? 'medium'
            : 'high'
          : tier > 1
            ? 'medium'
            : tier
              ? 'low'
              : floor
                ? 'nano'
                : 'mini';
    this.gap = tier > 2 ? 0 : tier ? 16.6 : 33;
    this.slow = 0;
  }
  draw2d(E: Emission[], dt: number) {
    // awaryjnie, gdy brak WebGL2
    const c = this.c2!,
      w = this.cv.width,
      h = this.cv.height;
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = `rgba(4,5,10,${1 - Math.exp((-dt / this.v.life) * 2)})`;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'lighter';
    for (const e of E) {
      const r = e.r * h * 4,
        x = e.x * w,
        y = (1 - e.y) * h,
        g = c.createRadialGradient(x, y, 0, x, y, r),
        k = e.c.map((q) => (q * 255) | 0).join();
      g.addColorStop(0, `rgba(${k},${clamp(e.a * 0.5)})`);
      g.addColorStop(1, `rgba(${k},0)`);
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }
}
