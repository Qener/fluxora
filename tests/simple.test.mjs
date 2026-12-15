import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, INSTRUMENTS, Library, MASTERS } from '../src/engine/library/index.ts';
import { FAMILIES, FAMILY, isInstrument, MOODS, synths } from '../src/engine/library/moods.ts';
import { MACROS, macroValue } from '../src/engine/macros.ts';
import { SettingsManager } from '../src/engine/settings.ts';

const memory = () => ({ get: (k, d) => d, set: () => true });
const make = () => new SettingsManager(memory(), new Library(memory()));

test('nastroje prostego widoku obejmują każdy zestaw i każdy instrument dokładnie raz', () => {
  assert.deepEqual(MOODS.flatMap((m) => m.masters).sort(), MASTERS.map((m) => m.id).sort());
  assert.deepEqual(MOODS.flatMap((m) => m.cats).sort(), [...CATEGORIES].sort());
  for (const c of CATEGORIES) assert.ok(FAMILY[c], c);
  const seen = [
    ...FAMILIES.flatMap((f) => f.ids),
    ...MOODS.flatMap((m) => m.cats.flatMap((c) => synths(c).map((i) => i.id)))
  ];
  assert.deepEqual(seen.sort(), INSTRUMENTS.map((i) => i.id).sort());
  for (const f of FAMILIES)
    for (const id of f.ids) assert.ok(isInstrument(id) && INSTRUMENTS.some((i) => i.id === id), id);
});
test('suwaki prostego widoku oddają ustawioną wartość i mieszczą się w zakresie', () => {
  const S = make();
  for (const m of MASTERS) {
    S.apply(S.lib.load(m.id, S.state));
    for (const id of Object.keys(MACROS)) {
      const v = macroValue(id, S.state);
      assert.ok(v >= 0 && v <= 1, m.id + id);
      for (const x of [0, 0.3, 0.5, 0.8, 1]) {
        S.macro(id, x);
        assert.ok(Math.abs(macroValue(id, S.state) - x) < 0.02, `${id} ${x} → ${macroValue(id, S.state)}`);
      }
    }
  }
});
test('„Od nowa" przywraca ostatnio wybrane brzmienie', () => {
  const S = make();
  S.solo('marimba');
  const a = JSON.stringify(S.snapshot());
  for (const id of Object.keys(MACROS)) S.macro(id, 0.9);
  assert.notEqual(JSON.stringify(S.snapshot()), a);
  S.restore();
  assert.equal(JSON.stringify(S.snapshot()), a);
});
test('wybór instrumentu w prostym widoku daje jedną słyszalną warstwę na całym ekranie', () => {
  const S = make();
  for (const i of INSTRUMENTS) {
    S.apply(S.lib.load('aurora', S.state));
    S.solo(i.id);
    assert.equal(S.state.layers.length, 1);
    assert.equal(S.state.layer.zone, 'all');
    assert.equal(S.title(), i.name);
    if (S.state.patch.s < 0.2) assert.ok(S.state.perf.att <= 0.1, i.id);
  }
});
