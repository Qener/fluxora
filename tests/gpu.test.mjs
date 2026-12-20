import assert from 'node:assert/strict';
import test from 'node:test';
import { gpuCap } from '../src/engine/gpu.ts';

test('poziom obrazu z układu graficznego', () => {
  assert.equal(gpuCap('Mali-G52 MC2'), 1); // Redmi Note 9, Redmi 10
  assert.equal(gpuCap('Mali-G52 MC2', 2), 1);
  assert.equal(gpuCap('Mali-G76 MC4'), 3);
  assert.equal(gpuCap('Mali-G57 MC2'), 1);
  assert.equal(gpuCap('Mali-G57 MC3'), 2);
  assert.equal(gpuCap('Mali-T830'), 1);
  assert.equal(gpuCap('Mali-G31 MP2'), 0);
  assert.equal(gpuCap('Adreno (TM) 618'), 2); // Redmi Note 9 Pro
  assert.equal(gpuCap('Adreno (TM) 610'), 1);
  assert.equal(gpuCap('Adreno (TM) 506'), 0);
  assert.equal(gpuCap('Adreno (TM) 740'), 3);
  assert.equal(gpuCap('PowerVR Rogue GE8320'), 0);
  assert.equal(gpuCap('ANGLE (Apple, M1)'), 3);
  assert.equal(gpuCap('Adreno (TM) 740', 2), 1); // mało pamięci
  assert.equal(gpuCap(''), 3);
});
