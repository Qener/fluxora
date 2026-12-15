import assert from 'node:assert/strict';
import test from 'node:test';
import { Device, GlitchWatch, tierOf } from '../src/engine/device.ts';

const memory = (o = {}) => {
  const d = { ...o };
  return { d, get: (k, v) => (k in d ? structuredClone(d[k]) : v), set: (k, v) => ((d[k] = structuredClone(v)), true) };
};

test('Poziom zależy od pomiaru, nie od liczby rdzeni', () => {
  assert.deepEqual([0.08, 0.2, 0.35, 0.9].map(tierOf), [3, 2, 1, 0]);
  const s = memory();
  const d = new Device(s);
  d.guess(0.35);
  assert.equal(d.audio, 1);
  d.bench(0.1);
  assert.deepEqual([d.audio, d.visual], [3, 3]);
  d.bench(0.5); // zajęty system nie psuje najlepszego wyniku
  assert.equal(d.audio, 3);
});
test('Zacięcia obniżają dźwięk i obraz, a poziom zostaje po ponownym uruchomieniu', () => {
  const s = memory();
  const d = new Device(s);
  d.bench(0.1);
  d.slowAudio();
  assert.deepEqual([d.audio, d.visual], [2, 2]);
  d.bench(0.1);
  assert.equal(d.audio, 2, 'sam pomiar nie przywraca poziomu, który się zacinał');
  assert.equal(new Device(s).audio, 2);
  new Device(s);
  assert.equal(new Device(s).audio, 3, 'po trzech spokojnych uruchomieniach wraca');
});
test('Nagłe zamknięcie daje lżejszy start, a powtórne najlżejszy', () => {
  const s = memory();
  const a = new Device(s);
  a.bench(0.1);
  a.alive(true);
  const b = new Device(s);
  assert.equal(b.crashed, true);
  assert.equal(b.audio, 2);
  const c = new Device(s);
  assert.equal(c.audio, 0);
  c.alive(false);
  assert.equal(new Device(s).crashed, false);
});
test('Strażnik reaguje na powtarzające się zacięcia, a nie na jedno', () => {
  const w = new GlitchWatch();
  let t = 0;
  let a = 0;
  const run = (n, lag) => {
    let hit = false;
    for (let i = 0; i < n; i++) {
      t += 2;
      a += 2 - lag;
      hit = w.check(a, t) || hit;
    }
    return hit;
  };
  assert.equal(run(5, 0), false);
  assert.equal(run(1, 0.2), false);
  assert.equal(run(6, 0.01), false);
  assert.equal(run(2, 0.2), true);
  t += 60; // telefon wrócił z uśpienia: to nie zacięcie
  assert.equal(run(2, 0), false);
});
