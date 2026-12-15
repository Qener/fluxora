import test from 'node:test';
import assert from 'node:assert/strict';
import { MappingEngine, SCALES, INSET } from '../src/engine/mapping.ts';
import { BASE_PATCH, BASE_PERF } from '../src/engine/sound.ts';
import { Transport } from '../src/engine/transport.ts';

const M = new MappingEngine();
const prog = (perf, t = {}) => ({
  patch: BASE_PATCH,
  perf: { ...BASE_PERF, ...perf },
  tonal: { root: 9, scale: 'minor', oct: 3, octs: 2, ...t }
});

test('krawędzie pola grają dokładnie od prymy do prymy', () => {
  for (const snap of [0, 0.6, 1]) {
    const p = prog({ snap });
    assert.equal(M.pitch(INSET, p), 57);
    assert.ok(Math.abs(M.pitch(1 - INSET, p) - 81) < 1e-9);
  }
});
test('pełne przyciąganie trafia tylko w nuty skali', () => {
  for (const scale in SCALES) {
    const p = prog({ snap: 1 }, { scale });
    for (let x = 0; x <= 1; x += 0.003) {
      const n = M.pitch(x, p) - 57;
      assert.ok(
        SCALES[scale][1].includes(((Math.round(n) % 12) + 12) % 12) && Math.abs(n - Math.round(n)) < 1e-9,
        scale + ' ' + n
      );
    }
  }
});
test('wysokość rośnie monotonicznie przy każdym przyciąganiu', () => {
  for (const snap of [0, 0.3, 0.6, 0.9, 1]) {
    const p = prog({ snap });
    let l = -1;
    for (let x = 0; x <= 1; x += 0.001) {
      const v = M.pitch(x, p);
      assert.ok(v >= l - 1e-9);
      l = v;
    }
  }
});
test('linie nut pokrywają się z mapowaniem', () => {
  const p = prog({ snap: 1 });
  for (const g of M.guides(p)) assert.ok(Math.abs(M.pitch(g.x, p) - g.midi) < 1e-9);
});
test('zmiana BPM nie przesuwa bieżącego miejsca w takcie', () => {
  let t = 10;
  const c = new Transport(() => t, 120);
  t = 13;
  const b = c.beat;
  c.setBpm(90);
  assert.ok(Math.abs(c.beat - b) < 1e-9);
});
