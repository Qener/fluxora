import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, LOCKS, STYLES, tame } from '../src/engine/generator.ts';
import { CATEGORIES, INSTRUMENTS, Library, MASTERS, MODES, RACKS, THEMES } from '../src/engine/library/index.ts';
import { MappingEngine } from '../src/engine/mapping.ts';
import { SettingsManager } from '../src/engine/settings.ts';
import { BASE_FX, BASE_PATCH, BASE_PERF, BASE_VIS } from '../src/engine/sound.ts';

const memory = (data = {}) => ({
  data,
  get: (k, d) => structuredClone(data[k] ?? d),
  set: (k, v) => ((data[k] = structuredClone(v)), true)
});
const lib = new Library(memory());
const finite = (o, name) => {
  for (const [k, v] of Object.entries(o)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${name}.${k}`);
};

test('biblioteka ma co najmniej 120 instrumentów w 17 kategoriach, bez powtórzeń', () => {
  assert.ok(INSTRUMENTS.length >= 120);
  assert.equal(CATEGORIES.length, 17);
  for (const c of CATEGORIES) assert.ok(INSTRUMENTS.filter((i) => i.cat === c).length >= 4, c);
  for (const list of [INSTRUMENTS, MODES, RACKS, THEMES, MASTERS])
    assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  assert.equal(new Set(INSTRUMENTS.map((x) => x.name)).size, INSTRUMENTS.length);
});
test('nazwy instrumentów mieszczą się w jednym wierszu przycisku', () => {
  for (const i of INSTRUMENTS) assert.ok(i.name.length <= 17, i.name);
});
test('każdy instrument, tryb, zestaw efektów, motyw i zestaw ma opis i zastosowanie', () => {
  for (const x of [...INSTRUMENTS, ...MODES, ...RACKS, ...THEMES, ...MASTERS, ...Object.values(STYLES)]) {
    assert.ok(x.d?.length > 10, x.name + ' opis');
    assert.ok(x.u?.length > 5, x.name + ' zastosowanie');
  }
});
test('każda pozycja biblioteki daje komplet skończonych parametrów', () => {
  const M = new MappingEngine();
  for (const i of INSTRUMENTS) {
    const p = lib.patch(i.id);
    assert.deepEqual(Object.keys(p).sort(), Object.keys(BASE_PATCH).sort(), i.id);
    finite(p, i.id);
  }
  for (const r of RACKS) assert.deepEqual(Object.keys(lib.fx(r.id)).sort(), Object.keys(BASE_FX).sort(), r.id);
  for (const t of THEMES) assert.deepEqual(Object.keys(lib.vis(t.id)).sort(), Object.keys(BASE_VIS).sort(), t.id);
  for (const m of MODES) assert.deepEqual(Object.keys(lib.perf(m.id)).sort(), Object.keys(BASE_PERF).sort(), m.id);
  for (const m of MASTERS) {
    const s = lib.load(m.id, { tonal: { root: 0, scale: 'minor', oct: 3, octs: 2 }, bpm: 100 });
    assert.ok(s.layers.length >= 1 && s.layers.length <= 4, m.id);
    for (const l of s.layers) assert.ok(lib.instrument(l.inst), m.id + ' ' + l.inst);
    finite(
      M.map({ x: 0.5, y: 0.5, speed: 1, swirl: 1 }, { patch: s.layers[0].patch, perf: s.perf, tonal: s.tonal }),
      m.id
    );
  }
});
test('motyw, efekty, tryb i instrument są niezależne', () => {
  const S = new SettingsManager(memory(), lib);
  const parts = () =>
    Object.fromEntries(['layers', 'perf', 'fx', 'vis', 'tonal', 'bpm'].map((k) => [k, JSON.stringify(S.state[k])]));
  const changed = (f) => {
    const a = parts();
    f();
    const b = parts();
    return Object.keys(a).filter((k) => a[k] !== b[k]);
  };
  assert.deepEqual(
    changed(() => S.setTheme('fire')),
    ['vis']
  );
  assert.deepEqual(
    changed(() => S.setRack('dub')),
    ['fx']
  );
  assert.deepEqual(
    changed(() => S.setMode('theremin')),
    ['perf']
  );
  assert.deepEqual(
    changed(() => S.setInstrument('marimba')),
    ['layers']
  );
});
test('ustawienia i presety ze starszych wersji przechodzą do nowego układu', () => {
  const tonal = { root: 2, scale: 'minor', oct: 4, octs: 1 };
  const old = memory({
    settings: { master: 0.6, presetId: 'ocean', bpm: 91, tonal },
    presets: [
      {
        id: 'u1',
        name: 'Mój',
        mode: 'bass',
        scale: 'phrygian',
        full: { patch: { cut: 500, snap: 0.4, y: 'timbre' }, fx: { rev: 0.2 }, vis: { curl: 5 } }
      }
    ]
  });
  const L = new Library(old);
  const S = new SettingsManager(old, L);
  assert.equal(S.title(), L.name('ocean'));
  assert.deepEqual(S.state.tonal, tonal);
  assert.equal(S.state.bpm, 91);
  assert.equal(S.state.master, 0.6);
  const p = L.load('u1', S.state);
  assert.equal(p.layers[0].patch.cut, 500);
  assert.equal(p.perf.snap, 0.4);
  assert.equal(p.perf.y, 'timbre');
  assert.deepEqual(old.data.presets, []);
  assert.equal(new Library(old).user.length, 1);
});
test('obraz wybrany ręcznie zostaje przy zmianie zestawu, a automatyczny idzie za zestawem', () => {
  const S = new SettingsManager(memory(), lib);
  S.apply(lib.load('zen', S.state), true, true);
  assert.equal(S.state.theme, 'zen');
  S.setTheme('acid');
  S.apply(lib.load('fire', S.state), true, true);
  assert.equal(S.state.theme, 'acid');
  assert.deepEqual(S.state.vis.pal, lib.vis('acid').pal);
  S.autoTheme();
  assert.equal(S.state.theme, 'fire');
  S.apply(lib.load('ocean', S.state), true, true);
  assert.equal(S.state.theme, 'ocean');
});
test('cofanie przywraca dokładnie poprzednie brzmienie', () => {
  const S = new SettingsManager(memory(), lib);
  const a = JSON.stringify(S.snapshot());
  S.apply(lib.load('acid', S.state));
  const b = JSON.stringify(S.snapshot());
  S.undo();
  assert.equal(JSON.stringify(S.snapshot()), a);
  S.redo();
  assert.equal(JSON.stringify(S.snapshot()), b);
});
test('generator trzyma się bezpiecznych granic i limitu warstw', () => {
  const start = lib.load('aurora', { tonal: { root: 0, scale: 'minor', oct: 3, octs: 2 }, bpm: 100 });
  for (const style of Object.keys(STYLES))
    for (let n = 0; n < 60; n++) {
      const s = generate(start, { style, amount: [0.1, 0.5, 1][n % 3], locks: new Set() }, lib, INSTRUMENTS);
      assert.ok(s.fx.delFb <= 0.6 && s.fx.echoFb <= 0.6 && s.fx.rev <= 0.7);
      assert.ok(s.layers.length >= 1 && s.layers.length <= 4);
      assert.ok(s.bpm >= 40 && s.bpm <= 200);
      for (const l of s.layers) {
        finite(l.patch, l.name);
        assert.ok(l.patch.res <= 13 && l.patch.lfoP <= 30, l.name);
      }
    }
});
test('generator nie rusza zablokowanych grup i parametrów', () => {
  const start = lib.load('aurora', { tonal: { root: 5, scale: 'dorian', oct: 3, octs: 2 }, bpm: 77 });
  const all = new Set(Object.keys(LOCKS));
  for (let n = 0; n < 20; n++) {
    const s = generate(start, { style: 'random', amount: 1, locks: all }, lib, INSTRUMENTS);
    assert.deepEqual(
      s.layers.map((l) => l.inst),
      start.layers.map((l) => l.inst)
    );
    assert.deepEqual([s.perf, s.vis, s.tonal, s.bpm], [start.perf, start.vis, start.tonal, start.bpm]);
    const t = generate(
      start,
      { style: 'aggressive', amount: 1, locks: new Set(['patch.cut', 'fx.rev', 'bpm']) },
      lib,
      INSTRUMENTS
    );
    assert.equal(t.fx.rev, start.fx.rev);
    assert.equal(t.bpm, 77);
    for (const l of t.layers) assert.equal(l.patch.cut, start.layers[0].patch.cut);
  }
});
test('intensywność poniżej 30% zachowuje instrumenty', () => {
  const start = lib.load('aurora', { tonal: { root: 5, scale: 'dorian', oct: 3, octs: 2 }, bpm: 77 });
  for (let n = 0; n < 40; n++) {
    const s = generate(start, { style: 'film', amount: 0.25, locks: new Set() }, lib, INSTRUMENTS);
    assert.deepEqual(
      s.layers.map((l) => l.inst),
      start.layers.map((l) => l.inst)
    );
  }
  assert.ok(tame(start));
});
