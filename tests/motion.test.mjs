import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeTriki, fromHex, toHex, TRIKI } from '../src/motion/driver.ts';
import { FrameParser, SampleClock, StreamStats } from '../src/motion/imu.ts';
import { Orientation } from '../src/motion/fusion.ts';
import { GestureDetector } from '../src/motion/detect.ts';
import { poseQuat, reading, Simulator } from '../src/motion/simulator.ts';
import { baseConfig, bend, complete, MOTION_MODES, TARGETS, withMode } from '../src/motion/config.ts';
import { AxisFilter, ease, FEELS, shape } from '../src/motion/feel.ts';
import { distance, GestureLab, trace } from '../src/motion/lab.ts';
import { chordOf, CHORDS } from '../src/engine/chords.ts';
import { MotionEngine, STALL } from '../src/motion/engine.ts';
import { DeviceManager } from '../src/motion/devices.ts';
import { MappingEngine, packMod, unpackMod } from '../src/engine/mapping.ts';
import { BASE_FX, BASE_PATCH, BASE_VIS } from '../src/engine/sound.ts';
import { GestureRecorder } from '../src/engine/recording/gesture-recorder.ts';
import { makeSession, sceneAt, timeline, toEvent, validate } from '../src/engine/recording/model.ts';

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} ≠ ${b} (±${e})`);
const raw = (v, st = 0) => [0x22, st, ...v.flatMap((x) => [x & 255, (x >> 8) & 255])];

// --- parser ---
test('komendy TRIKI zgadzają się z TrikiScope', () => {
  assert.equal(toHex(TRIKI.start(104)), '201000d007680003');
  assert.equal(toHex(TRIKI.start(52)), '201000d007340003');
  assert.equal(toHex(TRIKI.stop), '20000000000000');
  assert.deepEqual(fromHex('2201ff'), [0x22, 1, 255]);
  assert.ok(TRIKI.match('Triki 1733538611') && !TRIKI.match('JBL'));
});
test('ramka rozcięta na dowolne kawałki daje te same próbki', () => {
  const frames = Array.from({ length: 40 }, (_, i) => raw([i * 7, -i, 34, -300, 34, -2048], i % 2));
  const all = frames.flat();
  for (const size of [1, 3, 13, 14, 20, 37, 200]) {
    const p = new FrameParser(TRIKI.frame);
    const out = [];
    for (let i = 0; i < all.length; i += size) out.push(...p.push(all.slice(i, i + size)));
    assert.deepEqual(out, frames, 'porcja ' + size);
    assert.equal(p.dropped, 0);
  }
});
test('śmieci i zgubione bajty: parser wraca na granicę ramki, nie zmyśla próbek', () => {
  const f = Array.from({ length: 12 }, (_, i) => raw([i, 34, 290, 100, -100, -2040]));
  const p = new FrameParser(TRIKI.frame);
  const out = p.push([0xde, 0xad, 0x22, ...f[0], ...f[1], ...f[2], ...f[3]]);
  assert.deepEqual(out, f.slice(0, 4));
  assert.equal(p.resyncs, 1);
  const rest = p.push([...f[4].slice(0, 9), ...f.slice(5).flat()]);
  for (const x of rest.slice(1)) assert.ok(f.some((y) => y.join() === x.join()));
  assert.deepEqual(rest.slice(-6), f.slice(-6));
});
test('dekodowanie: skala, znak i przycisk', () => {
  const s = TRIKI.decode(raw([1429, -1429, 0, 2048, -2048, 1024], 1), 5);
  near(s.gx, 100, 0.1);
  near(s.gy, -100, 0.1);
  assert.deepEqual([s.ax, s.ay, s.az, s.button, s.t], [1, -1, 0.5, true, 5]);
  const b = TRIKI.decode(encodeTriki({ gx: 12, gy: -700, gz: 3, ax: 0.1, ay: -0.2, az: 0.97, button: false }), 0);
  near(b.gy, -700, 0.1);
  near(b.az, 0.97, 0.001);
});
test('zegar rozkłada paczki równo, mierzy prawdziwą częstotliwość i przeżywa przerwę', () => {
  const c = new SampleClock(104);
  let last = -1;
  let t = 0;
  for (let i = 0; i < 200; i++) {
    t = i * 0.03 + (i % 3) * 0.004;
    for (const x of c.stamp(t, 3)) {
      assert.ok(x > last);
      last = x;
    }
  }
  near(1 / c.period, 100, 2);
  const after = c.stamp(t + 5, 2);
  near(after[1], t + 5, 0.001);
});
test('statystyki liczą przerwy i częstotliwości', () => {
  const s = new StreamStats();
  for (let i = 0; i < 100; i++) s.add(i * 0.02, 2, 5);
  near(s.rate.hz, 100, 1);
  near(s.rate.packets, 50, 1);
  s.add(2.5, 2, 5);
  assert.equal(s.gaps, 1);
  near(s.worstGap, 520, 1);
});

// --- orientacja ---
const HZ = 104;
/** Przepuszcza przez filtr ruch opisany funkcją czasu. */
function run(o, from, to, pose, bias = [0, 0, 0], each) {
  const dt = 1 / HZ;
  let a = pose(from);
  for (let t = from + dt; t < to; t += dt) {
    const b = pose(t);
    const s = { t, ...reading(a, b, dt, bias) };
    o.update(s);
    each?.(t, o.pose, s);
    a = b;
  }
}
const P = (right, front, turn = 0) => ({ right, front, turn, button: false });
const go = (t, at, len, v) => v * Math.min(1, Math.max(0, (t - at) / len));

test('kalibracja mierzy offset żyroskopu i środek', () => {
  const o = new Orientation();
  run(o, 0, 1.2, () => P(10, -5), [1.5, -2, 0.7]);
  assert.ok(!o.settling && o.measured);
  o.bias.forEach((b, i) => near(b, [1.5, -2, 0.7][i], 0.05));
  near(o.pose.tiltX, 0, 0.3);
  near(o.pose.tiltY, 0, 0.3);
});
test('przechył w prawo i do przodu daje dodatnie osie o właściwym kącie', () => {
  for (const [r, f] of [
    [30, 0],
    [-30, 0],
    [0, 25],
    [0, -25]
  ]) {
    const o = new Orientation();
    run(o, 0, 3, (t) => P(go(t, 1, 0.5, r), go(t, 1, 0.5, f)));
    near(o.pose.tiltX, r, 1.5, 'X');
    near(o.pose.tiltY, f, 1.5, 'Y');
  }
});
test('środek można ustawić w dowolnym chwycie, także pionowo', () => {
  for (const q of [P(0, 80), P(85, 0), P(0, 178), P(40, 40)]) {
    const o = new Orientation();
    run(o, 0, 1, () => q);
    near(Math.hypot(o.pose.tiltX, o.pose.tiltY), 0, 0.5);
    run(o, 1, 2.5, (t) => P(q.right + go(t, 1, 0.4, 20), q.front));
    assert.ok(Math.hypot(o.pose.tiltX, o.pose.tiltY) > 2, JSON.stringify(q));
  }
});
test('obrót całego ciała (yaw) nie rusza punktu XY, nawet przez minutę z dryfem', () => {
  const o = new Orientation();
  let worst = 0;
  run(
    o,
    0,
    60,
    (t) => P(0, 0, t > 1 ? (t - 1) * 30 : 0),
    [0.6, -0.4, 1],
    (t, p) => t > 1 && (worst = Math.max(worst, Math.hypot(p.tiltX, p.tiltY)))
  );
  assert.ok(worst < 1.5, 'odchyłka ' + worst);
});
test('obrót wraca do zera, a w bezruchu nie dryfuje', () => {
  const o = new Orientation();
  let top = 0;
  run(
    o,
    0,
    20,
    (t) => P(0, 0, go(t, 1, 0.5, 60)),
    [0, 0, 1.2],
    (_, p) => (top = Math.max(top, p.twist))
  );
  near(top, 60, 8);
  near(o.pose.twist, 0, 3);
});
test('okrągły kontroler uczy się, gdzie jest prawo', () => {
  const o = new Orientation();
  // użytkownik trzyma kapsel obrócony: jego „prawo” to 90° w układzie czujnika
  run(o, 0, 1, () => P(0, 0));
  assert.equal(o.learnRight(), false);
  run(o, 1, 2, (t) => P(0, go(t, 1, 0.4, 25)));
  assert.equal(o.learnRight(), true);
  run(o, 2, 2.1, () => P(0, 25));
  near(o.pose.tiltX, 25, 1.5);
  near(o.pose.tiltY, 0, 1.5);
});
test('szarpnięcie nie przestawia środka', () => {
  const o = new Orientation();
  run(o, 0, 1, () => P(0, 0));
  const dt = 1 / HZ;
  for (let i = 0; i < 20; i++)
    o.update({ t: 1 + i * dt, gx: 0, gy: 0, gz: 0, ax: i % 2 ? 3 : -2.5, ay: 1, az: 1, button: false });
  near(Math.hypot(o.pose.tiltX, o.pose.tiltY), 0, 2);
});

// --- gesty ---
const still = { tiltX: 0, tiltY: 0, twist: 0, spin: 0, accel: 1, twistRate: 0 };
test('jedno uderzenie daje jedno zdarzenie, dwa rytmiczne dają dwa', () => {
  const d = new GestureDetector();
  const hits = [];
  for (let i = 0; i < 208; i++) {
    const t = i / HZ;
    // drgający impuls: kilka próbek ponad progiem i odbicie
    const k = [40, 41, 43, 44, 100, 101, 103].includes(i);
    for (const e of d.update(t, 1 / HZ, { ...still, accel: k ? 4 : 1 }, 0, false)) if (e.id === 'hit') hits.push(i);
  }
  assert.deepEqual(hits, [40, 100]);
});
test('potrząśnięcie to szybkie zmiany kierunku, a nie spokojne machanie', () => {
  const shake = (dps, hz) => {
    const d = new GestureDetector();
    let n = 0;
    for (let i = 0; i < 208; i++) {
      const v = dps * Math.sin((i / HZ) * 2 * Math.PI * hz);
      n += d.update(i / HZ, 1 / HZ, { ...still, spin: Math.abs(v) }, v, false).filter((e) => e.id === 'shake').length;
    }
    return n;
  };
  assert.ok(shake(600, 4) >= 1);
  assert.equal(shake(120, 2), 0);
  assert.equal(shake(500, 0.5), 0);
});
test('obrót ma kierunek, a dwa naciśnięcia przycisku to osobny gest', () => {
  for (const s of [1, -1]) {
    const d = new GestureDetector();
    const ids = [];
    for (let i = 0; i < 60; i++)
      for (const e of d.update(i / HZ, 1 / HZ, { ...still, spin: 600, twistRate: 600 * s }, 600 * s, false))
        ids.push(e.id);
    assert.deepEqual(ids, [s > 0 ? 'spinL' : 'spinR']);
  }
  const d = new GestureDetector();
  const press = (t, b) => d.update(t, 0.01, still, 0, b).map((e) => e.id);
  press(0, true);
  press(0.1, false);
  assert.deepEqual(press(0.2, true), ['double']);
  press(0.3, false);
  assert.deepEqual(press(1, true), []);
});

// --- ustawienia ---
test('martwa strefa, zakres i uszkodzone ustawienia', () => {
  assert.equal(shape(0.04, 0.05), 0);
  assert.equal(shape(2, 0.05), 1);
  near(shape(-0.525, 0.05), -0.5, 1e-9);
  const c = complete({
    mode: 'nie ma',
    hands: { L: { sens: 99, color: 'red', routes: [{ src: 'x', dst: 'y' }], button: 7 } }
  });
  assert.equal(c.mode, 'cursor');
  assert.equal(c.hands.L.sens, 3);
  assert.equal(c.hands.L.color, '#19d3ff');
  assert.deepEqual(c.hands.L.routes, []);
  assert.deepEqual(complete(null), complete(baseConfig()));
});
test('każdy tryb ma opis, a jego przypisania istnieją', () => {
  assert.equal(MOTION_MODES.length, 10);
  for (const m of MOTION_MODES) {
    assert.ok(m.d.length > 20);
    const c = withMode(baseConfig(), m.id);
    for (const h of Object.values(c.hands)) for (const r of h.routes) assert.ok(r.dst in TARGETS, m.id);
    assert.deepEqual(complete(JSON.parse(JSON.stringify(c))), c, m.id);
  }
});
test('efekty z ruchu: neutralnie bez zmian, w pełnym wychyleniu pełny efekt, zawsze w zakresie', () => {
  const all = Object.keys(TARGETS).filter((k) => k.startsWith('fx.'));
  for (const u of [-1, -0.3, 0, 0.4, 1])
    for (const dst of all) {
      const { fx } = bend(BASE_FX, BASE_VIS, [{ dst, u }], 0);
      for (const [k, v] of Object.entries(fx)) {
        assert.ok(Number.isFinite(v) && v >= 0, dst);
        if (k !== 'lp' && k !== 'hp') assert.ok(v <= 1, dst);
        if (u === 0) assert.equal(v, BASE_FX[k]);
        else if (u === 1 && dst !== 'fx.lp') assert.ok(v > BASE_FX[k], dst);
      }
    }
  assert.ok(bend(BASE_FX, BASE_VIS, [{ dst: 'fx.lp', u: -1 }]).fx.lp < 500);
});

// --- silnik ruchu ---
const prog = {
  name: 'T',
  patch: BASE_PATCH,
  tonal: { root: 0, scale: 'major', oct: 3, octs: 2 },
  pal: ['#000000', '#ffffff']
};
function rig(mode = 'cursor', change = {}) {
  const w = { t: 0, ev: [], fx: [], acts: [], marks: [], traces: [] };
  const M = new MappingEngine();
  const e = new MotionEngine(
    {
      now: () => w.t,
      input: (x) => w.ev.push(x),
      program: (h, sound) => ({ prog: { ...prog, name: sound || 'T' }, follow: !sound }),
      interval: (p, x, n) => {
        const d = Math.round(((x - 0.05) / 0.9) * M.degrees(p));
        return M.semis(d + n, p) - M.semis(d, p);
      },
      chord: (p, id) => chordOf(id, M.scale(p).length),
      trace: (x, side, playing, button) => w.traces.push({ x, side, playing, button }),
      fx: (m, b) => w.fx.push([m, b]),
      action: (a, s) => w.acts.push([a, s]),
      mark: (n, v) => w.marks.push([n, v])
    },
    baseConfig()
  );
  const c = withMode(baseConfig(), mode);
  for (const s of ['L', 'R']) Object.assign(c.hands[s], { smooth: 0.1 }, change.both, change[s]);
  e.setConfig(c);
  const last = { L: P(0, 0), R: P(0, 0) };
  w.e = e;
  w.run = (sec, poses) => {
    const dt = 1 / HZ;
    const end = w.t + sec;
    const t0 = w.t;
    while (w.t < end) {
      w.t += dt;
      for (const [s, f] of Object.entries(poses)) {
        const b = typeof f === 'function' ? f(w.t - t0) : f;
        e.feed(s, [{ t: w.t, ...reading(last[s], b, dt) }]);
        last[s] = b;
      }
      e.tick();
    }
  };
  w.on = () => {
    const open = new Set();
    for (const x of w.ev) x.type === 'up' ? open.delete(x.id) : open.add(x.id);
    return open.size;
  };
  w.start = (...sides) => {
    for (const s of sides) e.attach(s);
    w.run(0.8, Object.fromEntries(sides.map((s) => [s, P(0, 0)])));
  };
  return w;
}
const B = (o) => ({ ...o, button: true });

test('przycisk gra jak palec: dół, ruch, góra w tej samej nucie i na własnej ścieżce', () => {
  const w = rig();
  w.start('L');
  assert.equal(w.ev.length, 0);
  w.run(1, { L: (t) => B(P(go(t, 0, 0.5, 45), 0)) });
  assert.equal(w.ev[0].type, 'down');
  near(w.ev[0].x, 0.5, 0.05);
  assert.ok(w.ev.at(-1).x > 0.93, 'x ' + w.ev.at(-1).x);
  near(w.ev.at(-1).y, 0.5, 0.05);
  w.run(0.1, { L: P(45, 0) });
  assert.equal(w.ev.at(-1).type, 'up');
  assert.equal(new Set(w.ev.map((x) => x.id)).size, 1);
  assert.deepEqual([...new Set(w.ev.map((x) => x.lane))], ['mL']);
  assert.ok(w.ev.every((x) => x.src === 'live' && x.ctl === 'L'));
});
test('odwrócenie, zamiana osi, zasięg i czułość', () => {
  const end = (o) => {
    const w = rig('cursor', { L: o });
    w.start('L');
    w.run(1, { L: (t) => B(P(go(t, 0, 0.4, 20), 0)) });
    return w.ev.at(-1);
  };
  const a = end({});
  assert.ok(a.x > 0.6 && a.x < 0.8);
  near(end({ invX: true }).x, 1 - a.x, 0.03);
  near(end({ swap: true }).y, a.x, 0.03);
  assert.ok(end({ sens: 2 }).x > a.x + 0.12);
  assert.ok(end({ sens: 3, reach: 0.4 }).x <= 0.701);
});
test('aktywacja: przełącznik, ciągła, ruchem i gestem', () => {
  let w = rig('cursor', { L: { activation: 'toggle' } });
  w.start('L');
  w.run(0.1, { L: B(P(0, 0)) });
  w.run(0.5, { L: P(0, 0) });
  assert.equal(w.on(), 1);
  w.run(0.1, { L: B(P(0, 0)) });
  assert.equal(w.on(), 0);

  w = rig('cursor', { L: { activation: 'continuous' } });
  w.start('L');
  assert.equal(w.on(), 1);

  w = rig('cursor', { L: { activation: 'motion' } });
  w.start('L');
  assert.equal(w.on(), 0);
  w.run(0.6, { L: (t) => P(40 * Math.sin(t * 5), 0) });
  assert.equal(w.on(), 1);
  const at = 40 * Math.sin(3);
  w.run(0.8, { L: P(at, 0) });
  assert.equal(w.on(), 0);

  w = rig('cursor', { L: { activation: 'gesture', trigger: 'jolt' } });
  w.start('L');
  w.run(0.05, { L: { ...P(0, 0), jolt: 3 } });
  assert.equal(w.on(), 1);
  w.run(1, { L: P(0, 0) });
  assert.equal(w.on(), 0);
});
test('dwa kontrolery są niezależne, a rozłączenie jednego nie rusza drugiego', () => {
  const w = rig('dual');
  w.start('L', 'R');
  w.run(0.5, { L: B(P(20, 0)), R: B(P(-20, 0)) });
  assert.equal(w.on(), 2);
  assert.deepEqual([...new Set(w.ev.filter((x) => x.prog).map((x) => x.prog.name))].sort(), ['i:sub', 'i:superlead']);
  const L = w.ev.findLast((x) => x.lane === 'mL');
  const R = w.ev.findLast((x) => x.lane === 'mR');
  assert.ok(L.x > 0.6 && R.x < 0.4 && L.mod.pan < 0 && R.mod.pan > 0);
  w.e.detach('L');
  assert.equal(w.on(), 1);
  const n = w.ev.length;
  w.run(0.3, { R: B(P(-10, 5)) });
  assert.ok(w.ev.slice(n).every((x) => x.lane === 'mR' && x.type === 'move'));
  w.e.attach('L');
  w.run(0.9, { L: P(0, 0), R: B(P(-10, 5)) });
  w.run(0.1, { L: B(P(0, 0)), R: B(P(-10, 5)) });
  assert.equal(w.on(), 2);
});
test('przerwany strumień, pauza i zmiana trybu nie zostawiają wiszących nut', () => {
  const w = rig('dual');
  w.start('L', 'R');
  w.run(0.3, { L: B(P(0, 0)), R: B(P(0, 0)) });
  w.run(STALL + 0.1, { R: B(P(0, 0)) });
  assert.equal(w.on(), 1, 'L zgasł bez danych');
  w.run(0.1, { L: B(P(0, 0)), R: B(P(0, 0)) });
  assert.equal(w.on(), 2, 'L wrócił, bo przycisk nadal trzymany');
  w.e.pause(true);
  assert.equal(w.on(), 0);
  w.run(0.2, { L: B(P(0, 0)), R: B(P(0, 0)) });
  assert.equal(w.on(), 0);
  w.e.pause(false);
  w.run(0.1, { L: P(0, 0), R: P(0, 0) });
  for (const m of MOTION_MODES) {
    w.run(0.2, { L: P(0, 0), R: P(0, 0) });
    w.e.setConfig(withMode(w.e.config, m.id));
    assert.equal(w.on(), 0, 'po zmianie na ' + m.id);
    w.run(0.4, { L: B(P(10, 10)), R: B(P(-10, 10)) });
  }
  w.e.releaseAll();
  assert.equal(w.on(), 0);
});
test('bębny: przechył wybiera dźwięk, siła głośność, nuta sama się kończy', () => {
  const w = rig('drums');
  w.start('R');
  for (const [tilt, kit] of [
    [0, 'werbel'],
    [40, 'talerz'],
    [-40, 'klocek']
  ]) {
    w.run(0.6, { R: (t) => P(go(t, 0, 0.3, tilt), 0) });
    const n = w.ev.length;
    w.run(0.03, { R: { ...P(tilt, 0), jolt: 3 } });
    w.run(0.4, { R: P(tilt, 0) });
    const down = w.ev.slice(n).filter((x) => x.type === 'down');
    assert.equal(down.length, 1, kit);
    assert.equal(down[0].prog.name, 'i:' + kit);
    assert.equal(w.on(), 0);
    w.run(0.6, { R: (t) => P(tilt * (1 - go(t, 0, 0.3, 1)), 0) });
  }
});
test('Motion FX: zero nut, efekty idą za ruchem i wracają po rozłączeniu', () => {
  const w = rig('fx');
  w.start('L');
  w.run(1, { L: (t) => P(0, go(t, 0, 0.4, 45)) });
  assert.equal(w.ev.length, 0);
  const rev = w.fx.at(-1)[0].find((m) => m.dst === 'fx.rev');
  assert.ok(rev.u > 0.7);
  assert.ok(w.fx.length < 60, 'nie częściej niż co 40 ms: ' + w.fx.length);
  w.e.detach('L');
  assert.deepEqual(w.fx.at(-1), [[], 0]);
});
/** Szybkie kliknięcia: 80 ms w dole, 120 ms w górze. */
const clicks = (w, n, side = 'L', pose = P(0, 0)) => {
  for (let i = 0; i < n; i++) {
    w.run(0.08, { [side]: B(pose) });
    w.run(0.12, { [side]: pose });
  }
};
test('trzy kliknięcia włączają granie bez trzymania, kolejne trzy przywracają przycisk', () => {
  for (const activation of ['hold', 'toggle', 'motion', 'gesture']) {
    const w = rig('cursor', { L: { activation } });
    const said = [];
    w.e.on('always', (x) => said.push(x.on));
    w.start('L');
    clicks(w, 3);
    w.run(1, { L: P(0, 0) });
    assert.equal(w.on(), 1, activation + ': gra dalej');
    clicks(w, 1);
    w.run(0.6, { L: P(0, 0) });
    assert.equal(w.on(), 1, activation + ': jedno kliknięcie nie przerywa');
    clicks(w, 3);
    w.run(1, { L: P(0, 0) });
    assert.equal(w.on(), 0, activation + ': cisza');
    assert.deepEqual(said, [true, false]);
    if (activation === 'hold') {
      w.run(0.2, { L: B(P(0, 0)) });
      assert.equal(w.on(), 1);
      w.run(0.2, { L: P(0, 0) });
      assert.equal(w.on(), 0);
    }
  }
});
test('granie ciągłe: wolne nuty go nie włączają, przerwa w danych go nie kasuje, rozłączenie tak', () => {
  const w = rig('dual');
  w.start('L', 'R');
  for (let i = 0; i < 5; i++) {
    w.run(0.32, { L: B(P(0, 0)), R: P(0, 0) });
    w.run(0.05, { L: P(0, 0), R: P(0, 0) });
  }
  assert.equal(w.e.hand('L').always, false);
  w.run(0.5, { L: P(0, 0), R: P(0, 0) });
  clicks(w, 6);
  w.run(0.6, { L: P(0, 0), R: P(0, 0) });
  assert.equal(w.e.hand('L').always, false, 'szybkie granie to nie skrót');
  clicks(w, 3);
  w.run(0.5, { L: P(0, 0), R: P(0, 0) });
  assert.ok(w.e.isAlways('L') && !w.e.isAlways('R'));
  w.run(STALL + 0.2, { R: P(0, 0) });
  assert.equal(w.on(), 0);
  w.run(0.1, { L: P(0, 0), R: P(0, 0) });
  assert.equal(w.on(), 1);
  w.e.detach('L');
  w.e.attach('L');
  w.run(1, { L: P(0, 0), R: P(0, 0) });
  assert.equal(w.on(), 0);
});
test('przy „Cały czas” skrót wycisza i przywraca, a przycisk zmieniający zestawy go nie uruchamia', () => {
  let w = rig('fluid');
  w.start('L');
  assert.equal(w.on(), 1);
  clicks(w, 3);
  w.run(0.5, { L: P(0, 0) });
  assert.equal(w.on(), 0);
  clicks(w, 3);
  w.run(0.5, { L: P(0, 0) });
  assert.equal(w.on(), 1);
  w = rig('cursor', { L: { button: 'next' } });
  w.start('L');
  clicks(w, 3);
  w.run(0.6, { L: P(0, 0) });
  assert.equal(w.acts.length, 3);
  assert.equal(w.on(), 0);
});
test('podwójny i potrójny klik nie mylą się ze sobą', () => {
  const ids = (n, triple) => {
    const d = new GestureDetector();
    d.triple = triple;
    const out = [];
    for (let i = 0; i < 150; i++) {
      const at = i / 100;
      const down = at < n * 0.2 && at % 0.2 < 0.08;
      out.push(...d.update(at, 0.01, still, 0, down).map((e) => e.id));
    }
    return out;
  };
  assert.deepEqual(ids(2, true), ['double']);
  assert.deepEqual(ids(3, true), ['triple']);
  assert.deepEqual(ids(1, true), []);
  assert.deepEqual(ids(5, true), []);
  assert.deepEqual(ids(2, false), ['double']);
});
test('blokady: zablokowana oś stoi na środku, gesty milczą, reszta działa', () => {
  const w = rig('cursor', { L: { locks: ['tiltY', 'twist', 'gestures'], activation: 'continuous' } });
  w.start('L');
  w.run(1, { L: (t) => P(go(t, 0, 0.5, 40), go(t, 0, 0.5, 40), go(t, 0, 0.5, 60)) });
  const e = w.ev.at(-1);
  assert.ok(e.x > 0.75);
  assert.equal(e.y, 0.5);
  assert.ok(Math.abs(e.mod.cut) < 0.01);
  const n = w.ev.filter((x) => x.type === 'down').length;
  w.run(0.03, { L: { ...P(40, 40, 60), jolt: 3 } });
  w.run(0.2, { L: P(40, 40, 60) });
  assert.equal(w.ev.filter((x) => x.type === 'down').length, n, 'bez akcentu');
  assert.deepEqual(complete({ hands: { L: { locks: ['twist', 'zle'] } } }).hands.L.locks, ['twist']);
  // starszy zapis bez nowych pól dostaje domyślne
  const old = JSON.parse(JSON.stringify(baseConfig()));
  delete old.hands.L.locks;
  delete old.hands.L.gestures.triple;
  assert.deepEqual(complete(old), baseConfig());
});
test('rozbłysk efektów kończy się sam albo razem z rozłączeniem', () => {
  const w = rig('fx');
  w.start('L');
  w.run(0.1, { L: B(P(0, 0)) });
  assert.ok(w.fx.at(-1)[1] > 0);
  w.run(1.3, { L: P(0, 0) });
  assert.equal(w.fx.at(-1)[1], 0);
  w.run(0.1, { L: B(P(0, 0)) });
  w.e.detach('L');
  assert.deepEqual(w.fx.at(-1), [[], 0]);
});
test('Master i Cross: ruch drugiej ręki zmienia nutę pierwszej', () => {
  const w = rig('master');
  w.start('L', 'R');
  w.run(0.5, { L: B(P(0, 0)), R: (t) => P(go(t, 0, 0.3, 45), 0) });
  const e = w.ev.findLast((x) => x.lane === 'mL');
  assert.ok(e.mod.cut > 2);
  assert.ok(w.ev.every((x) => x.lane === 'mL'));
  const x = rig('cross');
  x.start('L', 'R');
  x.run(0.5, { L: (t) => P(0, go(t, 0, 0.3, 45)), R: B(P(0, 0)) });
  assert.ok(x.ev.findLast((y) => y.lane === 'mR').mod.cut > 1.8);
});
test('Harmony: prawa ręka dokłada dźwięki ze skali tylko wtedy, gdy lewa gra', () => {
  const w = rig('harmony');
  w.start('L', 'R');
  w.run(0.3, { L: P(0, 0), R: B(P(0, 0)) });
  assert.equal(w.on(), 0);
  w.run(0.3, { L: B(P(0, 0)), R: B(P(0, 0)) });
  assert.equal(w.on(), 2);
  const h = w.ev.findLast((x) => x.lane === 'mR');
  assert.ok([6, 7].includes(h.mod.pitch), 'kwinta ' + h.mod.pitch);
  w.run(0.5, { L: B(P(0, 0)), R: (t) => B(P(go(t, 0, 0.3, 14), 0)) });
  assert.equal(w.on(), 3, 'akord');
  w.run(0.2, { L: P(0, 0), R: B(P(14, 0)) });
  assert.equal(w.on(), 0);
});
test('akcje: przycisk i gesty poza graniem, akcent gra nutę od nowa', () => {
  const w = rig('cursor', {
    L: {
      button: 'next',
      activation: 'continuous',
      gestures: { shake: 'record', jolt: 'accent', spinL: 'none', spinR: 'none', double: 'none' }
    }
  });
  w.start('L');
  w.run(0.1, { L: B(P(0, 0)) });
  assert.deepEqual(w.acts, [['next', 'L']]);
  const n = w.ev.filter((x) => x.type === 'down').length;
  w.run(0.03, { L: { ...P(0, 0), jolt: 3 } });
  w.run(0.1, { L: P(0, 0) });
  assert.equal(w.ev.filter((x) => x.type === 'down').length, n + 1);
  assert.equal(w.on(), 1);
  assert.ok(w.marks.some(([k, v]) => k === 'motion.gesture' && v.id === 'jolt' && v.side === 'L'));
});

// --- mapowanie, nagrywanie, zgodność ---
test('zmiany z kontrolera trafiają do mapowania i przeżywają zapis', () => {
  const M = new MappingEngine();
  const g = { x: 0.5, y: 0.5, speed: 0, swirl: 0, press: 0 };
  const a = M.map(g, prog);
  const b = M.map({ ...g, mod: { pitch: 7, gain: 0.5, pan: 0.3, cut: 1, vib: 20, fm: 2, res: 5 } }, prog);
  near(b.midi - a.midi, 7, 1e-9);
  near(b.gain, a.gain / 2, 1e-9);
  near(b.cut - a.cut, 1, 1e-9);
  assert.deepEqual([b.fm, b.res, b.vib - a.vib], [2, 5, 20]);
  const mod = { pitch: 1.5, gain: 0.8, tint: -0.25 };
  assert.deepEqual(unpackMod(packMod(mod)), mod);
  assert.equal(packMod(undefined), undefined);
});
test('nagranie: każdy kontroler ma ścieżkę z nazwą, a odtworzenie nie potrzebuje sprzętu', () => {
  let t = 0;
  const r = new GestureRecorder();
  r.start(() => t);
  const ev = (type, id, side, x) => ({
    type,
    id,
    x,
    y: 0.5,
    speed: 0,
    swirl: 0,
    press: 0,
    src: 'live',
    prog,
    ...(side && {
      lane: 'm' + side,
      ctl: side,
      label: side === 'L' ? 'Lewy kontroler' : 'Prawy kontroler',
      mod: { gain: 0.8, pan: 0.2 }
    })
  });
  r.capture(ev('down', 'a', 'L', 0.2));
  r.capture(ev('down', 'b', 'R', 0.8));
  r.capture(ev('down', 'c', '', 0.5));
  t = 1;
  r.param('motion.gesture', { side: 'L', id: 'shake', force: 1 });
  r.param('fx.rev', 0.7);
  for (const [i, s] of [
    ['a', 'L'],
    ['b', 'R'],
    ['c', '']
  ])
    r.capture(ev('up', i, s, 0.5));
  const k = r.stop();
  assert.deepEqual(
    k.tracks.map((x) => [x.name, x.ctl]),
    [
      ['Lewy kontroler', 'L'],
      ['Prawy kontroler', 'R'],
      ['Partia 1', undefined]
    ]
  );
  const s = validate(JSON.parse(JSON.stringify(makeSession(k))));
  const out = timeline(s)
    .filter((x) => !x.a)
    .map((x) => toEvent(x, s));
  assert.deepEqual(out[0].mod, { gain: 0.8, pan: 0.2 });
  assert.ok(out.filter((x) => x.lane === s.tracks[2].id).every((x) => x.mod === undefined));
  let scene = { fx: { ...BASE_FX }, vis: { ...BASE_VIS }, bpm: 100 };
  for (const a of s.automation) scene = sceneAt(s, scene, a);
  assert.equal(scene.fx.rev, 0.7);
  assert.equal(scene.bpm, 100);
});

// --- urządzenia ---
class FakeBle {
  log = [];
  listen(h) {
    this.h = h;
  }
  async status() {
    return { supported: true, on: true, granted: true };
  }
  prepare = this.status;
  async scan(on) {
    this.log.push('scan ' + on);
  }
  async connect(a) {
    this.log.push('connect ' + a);
  }
  async disconnect(a) {
    this.log.push('disconnect ' + a);
  }
  async write(a, c, b) {
    this.log.push(`write ${a} ${toHex(b)}`);
  }
  async rssi() {}
}
const memory = () => {
  const m = new Map();
  return { get: (k, d) => (m.has(k) ? JSON.parse(m.get(k)) : d), set: (k, v) => (m.set(k, JSON.stringify(v)), true) };
};
const wait = () => new Promise((r) => setTimeout(r, 0));
async function radio(store = memory()) {
  const w = { t: 0, ble: new FakeBle(), got: [], store };
  w.m = new DeviceManager(w.ble, new Simulator(() => w.t), store, () => w.t);
  w.m.on('stream', (x) => w.got.push(`${x.side} ${x.on}`));
  await w.m.refresh();
  w.data = (a, n = 4) =>
    w.ble.h('data', {
      address: a,
      packets: [
        {
          t: w.t,
          bytes: Array(n)
            .fill(raw([0, 0, 0, 0, 0, 2048]))
            .flat()
        }
      ]
    });
  w.live = async (a) => {
    w.ble.h('state', { address: a, state: 'ready' });
    await wait();
    w.data(a, 30);
  };
  return w;
}
test('dwa kontrolery: wyszukanie, strony, strumienie i rozłączenie jednego', async () => {
  const w = await radio();
  await w.m.scan();
  w.ble.h('found', { address: 'A', name: 'Triki 1', rssi: -50 });
  w.ble.h('found', { address: 'B', name: 'Triki 2', rssi: -60 });
  w.ble.h('found', { address: 'C', name: 'Słuchawki', rssi: -40 });
  assert.deepEqual([...w.m.found.keys()], ['A', 'B']);
  for (const f of [...w.m.found.values()]) w.m.add(f);
  await w.live('A');
  await w.live('B');
  assert.deepEqual(
    w.m.list.map((d) => [d.saved.side, d.status]),
    [
      ['L', 'live'],
      ['R', 'live']
    ]
  );
  assert.ok(w.ble.log.includes('write A 201000d007680003'));
  assert.deepEqual(w.got, ['L true', 'R true']);
  w.ble.h('state', { address: 'A', state: 'lost' });
  assert.deepEqual(
    w.m.list.map((d) => d.status),
    ['wait', 'live']
  );
  assert.equal(w.got.at(-1), 'L false');
  // po przerwie menedżer szuka, a gdy kontroler się odezwie, łączy go z powrotem na tę samą stronę
  w.t += 1.2;
  w.data('B');
  w.m.tick();
  assert.equal(w.m.scanning, true);
  w.ble.h('found', { address: 'A', name: 'Triki 1', rssi: -70 });
  assert.equal(w.m.list[0].status, 'connecting');
  await w.live('A');
  assert.equal(w.got.at(-1), 'L true');
  w.m.assign(w.m.list[0], 'R');
  assert.deepEqual(
    w.m.list.map((d) => d.saved.side),
    ['R', 'L']
  );
});
test('cisza w strumieniu: najpierw ponowny start, potem nowe połączenie, a po 90 s koniec szukania', async () => {
  const w = await radio();
  w.m.add({ address: 'A', name: 'Triki 1' });
  await w.live('A');
  const starts = () => w.ble.log.filter((x) => x.startsWith('write A 2010')).length;
  assert.equal(starts(), 1);
  w.t += 1.5;
  w.m.tick();
  assert.equal(starts(), 2);
  assert.equal(w.got.at(-1), 'L false');
  for (let i = 0; i < 3; i++) {
    w.t += 2.6;
    w.m.tick();
  }
  assert.ok(w.ble.log.includes('disconnect A'));
  assert.equal(w.m.list[0].status, 'wait');
  w.t += 91;
  w.m.tick();
  assert.equal(w.m.list[0].status, 'asleep');
  assert.equal(w.m.scanning, false);
});
test('tło zatrzymuje nadawanie, powrót je wznawia, a pamięć trzyma urządzenia bez symulatora', async () => {
  const w = await radio();
  w.m.add({ address: 'A', name: 'Triki 1' });
  w.m.add({ address: 'sim:1', name: 'Symulator 1' });
  await w.live('A');
  w.m.sleep(true);
  assert.equal(w.ble.log.at(-1), 'write A 20000000000000');
  w.m.sleep(false);
  assert.equal(w.ble.log.at(-1), 'write A 201000d007680003');
  await w.m.sim?.disconnect?.('sim:1');
  for (const d of [...w.m.list]) if (d.sim) w.m.forget(d);
  const again = await radio(w.store);
  assert.deepEqual(
    again.m.list.map((d) => [d.address, d.saved.side, d.status]),
    [['A', 'L', 'off']]
  );
  await again.m.resume();
  assert.equal(again.m.list[0].status, 'wait');
  again.m.disconnect(again.m.list[0]);
});
test('zapis surowych danych odtwarza się w symulatorze i daje te same próbki', async () => {
  const w = await radio();
  w.m.add({ address: 'A', name: 'Triki 1' });
  await w.live('A');
  w.m.startLog(w.m.list[0]);
  for (let i = 0; i < 20; i++) {
    w.t += 0.03;
    w.data('A', 3);
  }
  const text = w.m.stopLog();
  assert.equal(JSON.parse(text.split('\n')[0]).format, 'trikiscope-raw');
  const s = new Simulator(() => w.t);
  const got = [];
  s.listen((k, e) => k === 'data' && got.push(...e.packets));
  const a = s.load(text);
  await s.connect(a);
  await s.write(a, '', TRIKI.start(104));
  w.t += 0.7;
  s.pump();
  await s.disconnect(a);
  assert.equal(got.length, 20);
  assert.equal(got[0].bytes.length, 42);
  assert.throws(() => s.load('nie to'));
});
test('poza kwaternionem: przechył w prawo opuszcza prawą krawędź', () => {
  const q = poseQuat(30, 0, 0);
  assert.ok(q[2] > 0);
});

// --- Motion 2.0: charakter ruchu ---
test('profile ruchu: pełne przechylenie dochodzi do brzegu, środek zostaje środkiem', () => {
  for (const [id, { v }] of Object.entries(FEELS)) {
    assert.equal(ease(shape(1, v.dead), v.curve), 1, id);
    assert.equal(ease(shape(0, v.dead), v.curve), 0, id);
    const f = new AxisFilter();
    // szybki wymach w bok, powolny powrót: dodatkowy zasięg nie może przesunąć środka
    for (let i = 0; i < 20; i++) f.update(i / 40, 350, 0.01, v);
    for (let i = 20; i >= 0; i--) f.update(i / 40, 40, 0.01, v);
    for (let i = 0; i < 200; i++) f.update(0, 0, 0.01, v);
    near(f.value, 0, 1e-6, id);
  }
});
test('szybki ruch sięga dalej niż wolny, a w spoczynku punkt stoi', () => {
  const run = (spin) => {
    const f = new AxisFilter();
    for (let i = 1; i <= 30; i++) f.update(i / 60, spin, 0.01, { smooth: 0.05, accel: 0.8, limit: 0 });
    return f;
  };
  const slow = run(30);
  const fast = run(380);
  assert.ok(fast.value > slow.value * 1.1, `${fast.value} > ${slow.value}`);
  for (let i = 0; i < 30; i++) fast.update(0.5, 0, 0.01, { smooth: 0.05, accel: 0.8, limit: 0 });
  const a = fast.value;
  for (let i = 0; i < 100; i++) fast.update(0.5, 0, 0.01, { smooth: 0.05, accel: 0.8, limit: 0 });
  near(fast.value, a, 1e-6);
});
test('ograniczenie skoków i wyprzedzenie trzymają się granic', () => {
  const f = new AxisFilter();
  f.update(1, 900, 0.01, { smooth: 0, accel: 0, limit: 2 });
  near(f.value, 0.04, 1e-9);
  const g = new AxisFilter();
  for (let i = 1; i <= 10; i++) g.update(i / 10, 900, 0.01, { smooth: 0, accel: 0, limit: 0 });
  assert.ok(Math.abs(g.ahead(40) - g.value) <= 0.07 + 1e-9);
  assert.equal(g.ahead(0), g.value);
  for (let i = 0; i < 40; i++) g.update(1, 0, 0.01, { smooth: 0, accel: 0, limit: 0 });
  near(g.ahead(40), g.value, 0.001, 'po zatrzymaniu wyprzedzenie znika');
});
test('wyprzedzenie zmniejsza błąd w płynnym ruchu, a przy zatrzymaniu kosztuje przeskok', () => {
  const c = { smooth: 0.35, accel: 0, limit: 0 };
  const run = (ms) => {
    const f = new AxisFilter();
    let err = 0;
    let over = 0;
    for (let i = 0; i < 300; i++) {
      const t = i / 104;
      const v = 0.6 * Math.sin(2 * Math.PI * 1.2 * t);
      f.update(v, Math.abs(Math.cos(2 * Math.PI * 1.2 * t)) * 200, 1 / 104, c);
      if (i > 60) err += (f.ahead(ms) - v) ** 2;
    }
    const g = new AxisFilter();
    for (let i = 0; i < 60; i++) {
      g.update(Math.min(0.5, i * 0.03), i < 17 ? 300 : 0, 1 / 104, c);
      over = Math.max(over, g.ahead(ms) - 0.5);
    }
    return { err: Math.sqrt(err / 240), over };
  };
  assert.ok(run(20).err < run(0).err);
  assert.ok(run(20).over > run(0).over);
});
test('ustawienia z wersji 0.10: domyślne dostają nowy profil, własne zostają bez zmian', () => {
  const plain = complete({ mode: 'cursor', hands: { L: { sens: 1, range: 45, dead: 0.05, smooth: 0.35 }, R: {} } });
  assert.equal(plain.hands.L.feel, 'balanced');
  const own = complete({ mode: 'cursor', hands: { L: { sens: 1.7, range: 45, dead: 0.05, smooth: 0.35 } } }).hands.L;
  assert.equal(own.feel, 'custom');
  assert.deepEqual([own.sens, own.curve, own.accel, own.limit, own.predict], [1.7, 0, 0, 0, 0]);
});

// --- kalibracja krok po kroku ---
test('kalibracja: spoczynek, środek, kierunek i zasięg z samego ruchu, bez dotykania ekranu', () => {
  const w = rig();
  w.start('L');
  const cal = w.e.startCalibration('L');
  w.run(0.9, { L: P(0, 0) });
  assert.equal(cal.step, 'neutral');
  assert.ok(cal.result.bias);
  w.run(2, { L: P(0, 0) });
  assert.equal(cal.step, 'neutral', 'czeka, aż ktoś weźmie go do ręki');
  // inna pozycja gry niż na stole, z lekkim drżeniem
  w.run(0.4, { L: (t) => P(go(t, 0, 0.3, 12), 0) });
  w.run(1.6, { L: (t) => P(12 + Math.sin(t * 30) * 0.3, 0) });
  assert.equal(cal.step, 'right');
  assert.ok(cal.result.tremor < 1, 'drżenie ' + cal.result.tremor);
  // „w prawo” w układzie ręki to tutaj przód–tył kontrolera
  w.run(0.5, { L: (t) => B(P(12, go(t, 0, 0.4, 32))) });
  w.run(0.7, { L: B(P(12, 32)) });
  assert.equal(cal.step, 'range');
  near(Math.abs(w.e.hand('L').orient.grip), 90, 12, 'chwyt');
  const way = [
    [12, 34],
    [12, -34],
    [46, 0],
    [-22, 0],
    [12, 0]
  ];
  let from = [12, 32];
  for (const to of way) {
    const a = from;
    w.run(0.5, { L: (t) => P(a[0] + go(t, 0, 0.45, to[0] - a[0]), a[1] + go(t, 0, 0.45, to[1] - a[1])) });
    w.run(0.1, { L: P(...to) });
    from = to;
  }
  assert.equal(cal.step, 'done');
  near(cal.result.range, 32, 5, 'zasięg');
  assert.equal(w.ev.length, 0, 'podczas kalibracji kontroler milczy, także z przyciskiem');
  w.e.stopCalibration('L');
  w.run(0.2, { L: B(P(12, 0)) });
  assert.equal(w.ev[0].type, 'down');
});
test('kalibracja: poruszony kontroler nie zalicza spoczynku, a kroki można pominąć', () => {
  const w = rig();
  w.start('L');
  const cal = w.e.startCalibration('L');
  w.run(3, { L: (t) => P(Math.sin(t * 9) * 30, 0) });
  assert.equal(cal.step, 'still');
  assert.ok(!cal.result.bias);
  for (const s of ['neutral', 'right', 'range', 'done']) {
    cal.skip();
    assert.equal(cal.step, s);
  }
  assert.equal(cal.result.range, undefined);
});

// --- akordy i trafianie w nuty ---
test('Air Chords: przycisk gra trójdźwięk w skali, obrót wybiera inny, puszczenie gasi wszystko', () => {
  const w = rig('chords');
  w.start('L');
  w.run(0.2, { L: B(P(0, 0)) });
  assert.equal(w.ev.filter((x) => x.type === 'down').length, 3);
  const pitches = new Map(w.ev.filter((x) => x.type === 'down').map((x) => [x.id, x.mod.pitch ?? 0]));
  assert.deepEqual([...pitches.values()], [0, 4, 7]);
  w.run(0.2, { L: P(0, 0) });
  assert.equal(w.on(), 0);
  w.ev.length = 0;
  w.run(0.25, { L: (t) => P(0, 0, go(t, 0, 0.2, -60)) });
  w.run(0.2, { L: B(P(0, 0, -60)) });
  const n = w.ev.filter((x) => x.type === 'down').length;
  assert.ok(n === 3 || n === 4);
  w.e.detach('L');
  assert.equal(w.on(), 0);
});
test('akordy mieszczą się w skali o dowolnej liczbie nut', () => {
  for (const id of Object.keys(CHORDS)) {
    assert.deepEqual([...chordOf(id, 7)], [...CHORDS[id][1]]);
    for (const d of chordOf(id, 5)) assert.ok(d >= 1 && Number.isInteger(d));
  }
  assert.deepEqual(chordOf('octave', 5), [5]);
});

// --- własne gesty ---
const zigzag = (t) => P(Math.abs(((t * 3) % 2) - 1) * 50 - 25, go(t, 0, 1.3, 30));
const circle = (t) => P(Math.sin(t * 6) * 28, (1 - Math.cos(t * 6)) * 28);
const eight = (t) => P(Math.sin(t * 5) * 28, Math.sin(t * 10) * 20);
const draw = (f, sec, speed = 1, size = 1) => {
  const w = rig('cursor', { both: { locks: [] } });
  w.start('L');
  const from = f(0);
  w.run(0.5, { L: P(from.right * size, from.front * size) });
  w.traces.length = 0;
  w.run(sec / speed, {
    L: (t) => {
      const p = f(t * speed);
      return P(p.right * size, p.front * size);
    }
  });
  const end = f(sec);
  w.run(0.5, { L: P(end.right * size, end.front * size) });
  return w.traces;
};
const labStore = () => {
  const m = new Map();
  return { get: (k, d) => (m.has(k) ? JSON.parse(m.get(k)) : d), set: (k, v) => !!m.set(k, JSON.stringify(v)) };
};
test('Gesture Lab: rozpoznaje zygzak, koło i ósemkę mimo innego tempa i rozmiaru', () => {
  const shapes = { Zygzak: [zigzag, 1.3], Koło: [circle, 1.05], Ósemka: [eight, 1.26] };
  const store = labStore();
  const lab = new GestureLab(store);
  for (const [name, [f, sec]] of Object.entries(shapes)) {
    const g = lab.create(name);
    lab.edit(g.id, { action: 'loop' });
    lab.capture(g.id);
    for (const [sp, sz] of [
      [1, 1],
      [1.15, 0.9],
      [0.9, 1.1]
    ]) {
      const got = draw(f, sec, sp, sz);
      assert.equal(got.length, 1, `${name}: jeden ruch, jeden ślad`);
      lab.take(got[0].x, 'L', 0, false, false);
    }
    lab.capture(null);
    assert.ok(lab.ready(lab.get(g.id)));
  }
  const seen = [];
  lab.on('match', ({ g }) => seen.push(g.name));
  let t = 10;
  for (const [f, sec] of Object.values(shapes))
    for (const [sp, sz] of [
      [1.25, 1.2],
      [0.8, 0.8]
    ])
      lab.take(draw(f, sec, sp, sz)[0].x, 'L', (t += 5), false, false);
  assert.deepEqual(seen, ['Zygzak', 'Zygzak', 'Koło', 'Koło', 'Ósemka', 'Ósemka']);
  // zwykłe przechylenie i powrót nie są żadnym z nich
  seen.length = 0;
  for (const x of draw((u) => P(Math.sin(u * 5) * 40, 0), 0.63)) lab.take(x.x, 'L', (t += 5), false, false);
  assert.deepEqual(seen, []);
  assert.equal(new GestureLab(store).list.length, 3, 'gesty przeżywają ponowne uruchomienie');
});
test('Gesture Lab: ochrona przed przypadkiem i powtórzeniem', () => {
  const lab = new GestureLab(labStore());
  const g = lab.create('Koło');
  lab.capture(g.id);
  const x = draw(circle, 1.05)[0].x;
  for (let i = 0; i < 2; i++) lab.take(x, 'L', 0, false, false);
  lab.capture(null);
  const seen = [];
  lab.on('match', () => seen.push(1));
  lab.take(x, 'L', 1, false, false);
  assert.equal(seen.length, 0, 'dwa powtórzenia to za mało');
  lab.capture(g.id);
  lab.take(x, 'L', 1, false, false);
  lab.capture(null);
  lab.take(x, 'L', 2, true, false);
  assert.equal(seen.length, 0, 'podczas grania milczy');
  lab.take(x, 'L', 3, false, false);
  lab.take(x, 'L', 3.3, false, false);
  assert.equal(seen.length, 1, 'i nie powtarza się od razu');
  lab.edit(g.id, { when: 'button' });
  lab.take(x, 'L', 9, false, false);
  assert.equal(seen.length, 1);
  lab.take(x, 'L', 9, true, true);
  assert.equal(seen.length, 2);
  lab.test(true);
  lab.take(x, 'L', 20, true, true);
  assert.equal(seen.length, 2, 'próba nie wykonuje akcji');
  assert.ok(lab.last.ok);
});
test('ślad: stała długość, znormalizowany, drobne drgnięcie odpada', () => {
  const line = (k) => Array.from({ length: 30 }, (_, i) => [i / 60, i * k, 0, 0]);
  assert.equal(trace(line(0.1)), null);
  const t = trace(line(2));
  assert.equal(t.p.length, 96);
  near(distance(t, t), 0, 1e-9);
  near(distance(t, trace(line(5))), 0, 0.02);
});
