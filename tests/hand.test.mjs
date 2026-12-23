import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AirHands, STALL } from '../src/hand/engine.ts';
import { Exposure } from '../src/hand/light.ts';
import { complete, DEFAULTS } from '../src/hand/link.ts';
import { COAST, HandTracker, OneEuro, openness, palm } from '../src/hand/track.ts';
import { BASE_PATCH } from '../src/engine/sound.ts';

// Punkty policzone przez model ze zdjęć testowych MediaPipe: otwarta dłoń, sam palec wskazujący, dwa palce.
const POSES = JSON.parse(readFileSync(new URL('hand-poses.json', import.meta.url), 'utf8'));
const OPEN = POSES.open.hands[0];
const SHUT = POSES.pointing.hands[0];
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} ≠ ${b} (±${e})`);

/** Ta sama dłoń ze środkiem w (x, y) obrazu i o danej wielkości. */
function at(pose, x, y, size = 0.25, score = 0.95) {
  const p = palm(pose.image, 1);
  const k = size / p.size;
  return {
    score,
    world: pose.world,
    image: pose.image.map((q) => [x + (q[0] - p.x) * k, y + (q[1] - p.y) * k, q[2] * k])
  };
}
const DT = 1 / 30;
function run(tr, n, hands, from = 0) {
  let out = [];
  for (let i = 0; i < n; i++) out = tr.update({ t: from + i * DT, aspect: 1, hands: hands(i) });
  return out;
}
const rotate = (p, a, b) => {
  const [x, y, z] = p;
  const [x1, z1] = [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)];
  return [x1, y * Math.cos(b) - z1 * Math.sin(b), y * Math.sin(b) + z1 * Math.cos(b)];
};

test('otwarcie dłoni liczy wyprostowane palce i nie zależy od obrotu dłoni', () => {
  assert.ok(openness(OPEN.world) > 0.65);
  near(openness(POSES.victory.hands[0].world), 0.5, 0.1);
  near(openness(SHUT.world), 0.25, 0.1);
  for (const a of [0, 0.7, 1.5])
    for (const b of [0, 0.8, -1.2]) near(openness(OPEN.world.map((p) => rotate(p, a, b))), openness(OPEN.world), 1e-6);
});
test('ruch jest lustrzany, a góra ekranu to dalej od grającego', () => {
  const tr = new HandTracker({ ...DEFAULTS });
  const [right] = run(tr, 30, () => [at(OPEN, 0.3, 0.3)]);
  assert.ok(right.x > 0.7 && right.y > 0.7, `${right.x} ${right.y}`);
  const [mid] = run(new HandTracker({ ...DEFAULTS }), 30, () => [at(OPEN, 0.5, 0.5)]);
  near(mid.x, 0.5, 0.01);
  near(mid.y, 0.5, 0.01);
});
test('pojedyncza pomyłka modelu nie gra, a niepewna dłoń się nie pojawia', () => {
  const tr = new HandTracker({ ...DEFAULTS });
  assert.equal(tr.update({ t: 0, aspect: 1, hands: [at(OPEN, 0.5, 0.5)] }).length, 0);
  assert.equal(run(new HandTracker({ ...DEFAULTS }), 10, () => [at(OPEN, 0.5, 0.5, 0.25, 0.5)]).length, 0);
});
test('dwie dłonie zachowują numery, a zdublowana dłoń liczy się raz', () => {
  const tr = new HandTracker({ ...DEFAULTS });
  const pair = (i) => {
    const l = [at(OPEN, 0.25 + i * 0.003, 0.5), at(OPEN, 0.75 - i * 0.003, 0.5)];
    return i % 2 ? l : l.reverse(); // model zwraca je w dowolnej kolejności
  };
  const first = run(tr, 5, pair).map((h) => [h.slot, h.x > 0.5]);
  const later = run(tr, 40, (i) => pair(i + 5), 5 * DT).map((h) => [h.slot, h.x > 0.5]);
  assert.deepEqual(first.sort(), later.sort());
  assert.equal(run(new HandTracker({ ...DEFAULTS }), 5, () => [at(OPEN, 0.5, 0.5), at(OPEN, 0.52, 0.5)]).length, 1);
  assert.equal(run(new HandTracker({ ...DEFAULTS, hands: 1 }), 5, pair).length, 1);
});
test('krótkie zgubienie dłoni nie przerywa, dłuższe ją usuwa', () => {
  const tr = new HandTracker({ ...DEFAULTS });
  run(tr, 10, () => [at(OPEN, 0.5, 0.5)]);
  const t = 9 * DT;
  const none = (d) => tr.update({ t: t + d, aspect: 1, hands: [] }).length;
  assert.equal(none(COAST * 0.8), 1);
  assert.equal(none(COAST * 1.2), 0);
});
test('pięść wycisza, a jedna błędna klatka nie', () => {
  const tr = new HandTracker({ ...DEFAULTS });
  assert.ok(run(tr, 12, () => [at(OPEN, 0.5, 0.5)])[0].playing);
  assert.ok(run(tr, 1, () => [at(SHUT, 0.5, 0.5)], 12 * DT)[0].playing);
  assert.ok(!run(tr, 15, () => [at(SHUT, 0.5, 0.5)], 13 * DT)[0].playing);
  assert.ok(run(tr, 15, () => [at(OPEN, 0.5, 0.5)], 28 * DT)[0].playing);
});
test('filtr tłumi drżenie, a szybki ruch dogania w ułamku sekundy', () => {
  const f = new OneEuro(1.7, 7);
  let lo = 1;
  let hi = 0;
  for (let i = 0; i < 90; i++) {
    const v = f.next(0.5 + (i % 2 ? 0.01 : -0.01), i * DT);
    if (i > 30) [lo, hi] = [Math.min(lo, v), Math.max(hi, v)];
  }
  assert.ok(hi - lo < 0.012, `drżenie ${hi - lo}`);
  let v = 0;
  for (let i = 90; i < 96; i++) v = f.next(0.9, i * DT);
  assert.ok(v > 0.84, `po 0,2 s: ${v}`);
});
test('ciemna dłoń jest rozjaśniana, a gdy jej nie widać, jasność się zmienia w poszukiwaniu', () => {
  const e = new Exposure();
  for (let i = 0; i < 60; i++) e.update(50, true);
  near(e.gain, 118 / 50, 0.05);
  for (let i = 0; i < 60; i++) e.update(150, true);
  assert.equal(e.gain, 1);
  const seen = new Set();
  for (let i = 0; i < 40; i++) seen.add(e.update(60, false).toFixed(1));
  assert.ok(seen.size >= 3 && seen.has('1.0'));
});

function player() {
  let now = 0;
  const log = [];
  const prog = { patch: BASE_PATCH, perf: { snap: 1, y: 'filter' } };
  const air = new AirHands({ input: (e) => log.push(e), prog: () => prog, now: () => now });
  return { air, log, prog, go: (dt) => (now += dt) };
}
const hand = (slot, x, playing = true) => ({ slot, x, y: 0.5, open: 0.8, playing });
test('dłoń gra jedną nutę od otwarcia do zamknięcia, z własną ścieżką', () => {
  const { air, log, go } = player();
  air.update([hand(0, 0.2), hand(1, 0.8)]);
  go(0.03);
  air.update([hand(0, 0.3), hand(1, 0.8)]);
  go(0.03);
  air.update([hand(0, 0.3, false), hand(1, 0.8)]);
  assert.deepEqual(
    log.map((e) => e.type + e.lane),
    ['downair0', 'downair1', 'moveair0', 'moveair1', 'upair0', 'moveair1']
  );
  assert.equal(new Set(log.map((e) => e.id)).size, 2);
  air.release();
  assert.equal(air.playing, 0);
});
test('theremin płynie bez skoków, a „Jak palec” bierze brzmienie bez zmian', () => {
  const { air, log, prog } = player();
  air.update([hand(0, 0.2)]);
  assert.deepEqual([log[0].prog.perf.snap, log[0].prog.perf.y], [0, 'volume']);
  air.setStyle('touch');
  assert.equal(log.at(-1).type, 'up');
  air.update([hand(0, 0.2)]);
  assert.equal(log.at(-1).prog, prog);
});
test('gdy aparat stanie, dźwięk gaśnie sam', () => {
  const { air, go } = player();
  air.update([hand(0, 0.2)]);
  go(STALL * 0.5);
  air.tick();
  assert.equal(air.playing, 1);
  go(STALL);
  air.tick();
  assert.equal(air.playing, 0);
});
test('uszkodzone ustawienia wracają do domyślnych', () => {
  assert.deepEqual(complete(null), DEFAULTS);
  assert.deepEqual(complete({ hands: 7, reach: 'x', smooth: 9, style: 'toString' }), { ...DEFAULTS, smooth: 1 });
});
