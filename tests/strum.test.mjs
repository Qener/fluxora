import assert from 'node:assert/strict';
import test from 'node:test';
import { degree, Strum } from '../src/engine/strum.ts';

const XS = [0.1, 0.3, 0.5, 0.7, 0.9];
const ev = (type, x, id = 'p1') => ({ type, id, src: 'live', x, y: 0.5, speed: 0.2, swirl: 0, press: 0 });
test('najbliższa nuta z histerezą na granicy', () => {
  assert.equal(degree(XS, 0.31), 1);
  assert.equal(degree(XS, 0.41, 1), 1); // tuż za połową: zostaje
  assert.equal(degree(XS, 0.46, 1), 2);
  assert.equal(degree(XS, 0.95, 1), 4); // szybki ruch przeskakuje kilka nut
});
test('każda nuta osobno: koniec poprzedniej przed początkiem następnej', () => {
  const s = new Strum();
  const out = [];
  const feed = (e, on = true) => out.push(...s.feed(e, on, () => XS).map((x) => x.type + ':' + x.id));
  feed(ev('down', 0.1));
  feed(ev('move', 0.15));
  feed(ev('move', 0.31));
  feed(ev('move', 0.52));
  feed(ev('up', 0.52));
  assert.deepEqual(out, ['down:p1', 'move:p1', 'up:p1', 'down:p1~1', 'up:p1~1', 'down:p1~2', 'up:p1~2']);
  // każdy początek ma swój koniec
  const d = out.filter((x) => x.startsWith('down')).map((x) => x.slice(5));
  const u = out.filter((x) => x.startsWith('up')).map((x) => x.slice(3));
  assert.deepEqual(d, u);
});
test('wyłączone albo jedna nuta: gest przechodzi bez zmian', () => {
  const s = new Strum();
  for (const e of [ev('down', 0.1), ev('move', 0.9), ev('up', 0.9)])
    assert.deepEqual(
      s.feed(e, false, () => XS),
      [e]
    );
  const one = new Strum();
  for (const e of [ev('down', 0.1, 'p2'), ev('move', 0.9, 'p2')])
    assert.deepEqual(
      one.feed(e, true, () => [0.5]),
      [e]
    );
});
