import test from 'node:test';
import assert from 'node:assert/strict';
import { MappingEngine } from '../src/engine/mapping.ts';
import { Library } from '../src/engine/library/index.ts';
import { BASE_FX, BASE_PATCH } from '../src/engine/sound.ts';
import { completeZones, ZONE_PRESETS, zoneAt, ZoneRouter } from '../src/engine/zones.ts';

const store = { get: (k, d) => d, set: () => true };
function rig(cells, cols, rows = 1) {
  const w = { ev: [], fx: {}, acts: [] };
  const prog = {
    name: 'T',
    patch: BASE_PATCH,
    layers: [],
    perf: { att: 0.5 },
    pal: ['#000000'],
    tonal: { root: 0, scale: 'major', oct: 3, octs: 2 }
  };
  const core = {
    settings: { prog, lib: new Library(store), state: { tonal: prog.tonal, bpm: 100 } },
    mapping: new MappingEngine(),
    base: { fx: BASE_FX },
    input: (e) => w.ev.push(e),
    overlay: (src, fx) => (w.fx = fx)
  };
  w.z = new ZoneRouter(core, store);
  w.z.on('action', (a) => w.acts.push(a));
  w.z.set({ on: true, cols, rows, cells: cells.map(([kind, v = '']) => ({ kind, v })) });
  w.g = (type, x, y = 0.5, o = {}) =>
    w.z.input({ type, id: 'a', x, y, speed: 0, swirl: 0, press: 0, src: 'live', ...o });
  w.open = () => {
    const s = new Set();
    for (const e of w.ev) e.type === 'up' ? s.delete(e.id) : s.add(e.id);
    return s.size;
  };
  return w;
}
test('wyłączone strefy niczego nie zmieniają', () => {
  const w = rig([['inst', 'i:sub'], ['none']], 2);
  w.z.set({ on: false });
  w.g('down', 0.2);
  w.g('up', 0.2);
  assert.equal(w.ev[0].id, 'a');
  assert.equal(w.ev[0].prog, undefined);
});
test('przejazd przez granicę: stara nuta gaśnie, nowa gra innym instrumentem, nic nie wisi', () => {
  const w = rig([['inst', 'i:sub'], ['none']], 2);
  w.g('down', 0.2);
  assert.equal(w.ev[0].prog.name, w.z.c.settings.lib.instrument('sub').name);
  w.g('move', 0.505);
  assert.equal(w.ev.at(-1).type, 'move', 'tuż za linią jeszcze stara strefa');
  w.g('move', 0.6);
  assert.deepEqual(
    w.ev.slice(-2).map((e) => e.type),
    ['up', 'down']
  );
  assert.equal(w.ev.at(-1).prog.name, 'T');
  assert.equal(w.open(), 1);
  w.g('up', 0.6);
  assert.equal(w.open(), 0);
  assert.equal(w.z.active.size, 0);
});
test('to samo brzmienie po obu stronach to ślizg, nie nowe uderzenie; oktawa zmienia wysokość', () => {
  const w = rig(
    [
      ['range', '-1'],
      ['range', '1']
    ],
    2
  );
  w.g('down', 0.2);
  w.g('move', 0.8);
  assert.deepEqual(
    w.ev.map((e) => e.type),
    ['down', 'move']
  );
  assert.deepEqual(
    w.ev.map((e) => e.mod.pitch),
    [-12, 12]
  );
});
test('akord gra wszystkie nuty w skali i wszystkie gasi', () => {
  const w = rig([['chord', 'triad']], 1);
  w.g('down', 0.05);
  assert.deepEqual(
    w.ev.map((e) => e.mod?.pitch ?? 0),
    [0, 4, 7]
  );
  w.g('up', 0.05);
  assert.equal(w.open(), 0);
});
test('looper reaguje na dotknięcie, a nie na przejazd, i milczy', () => {
  const w = rig([['loop', 'dub'], ['none']], 2);
  w.g('down', 0.2);
  w.g('up', 0.2);
  assert.deepEqual(w.acts, ['dub']);
  assert.equal(w.ev.length, 0);
  w.g('down', 0.8);
  w.g('move', 0.2);
  assert.deepEqual(w.acts, ['dub']);
  assert.equal(w.open(), 0);
});
test('efekt rośnie z wysokością i znika po wyjściu ze strefy', () => {
  const w = rig([['fx', 'rev'], ['none']], 2);
  w.g('down', 0.2, 0.9);
  const hi = w.fx.rev;
  w.g('move', 0.2, 0.1);
  assert.ok(hi > w.fx.rev && w.fx.rev >= BASE_FX.rev);
  w.g('move', 0.8, 0.5);
  assert.deepEqual(w.fx, {});
  w.g('up', 0.8);
});
test('zmiana układu w trakcie gry gasi nuty', () => {
  const w = rig(
    [
      ['drum', 'stopa'],
      ['chord', 'seventh']
    ],
    2
  );
  w.g('down', 0.8);
  assert.equal(w.open(), 4);
  w.z.set({ cols: 3 });
  assert.equal(w.open(), 0);
});
test('palec i kontroler można włączyć osobno', () => {
  const w = rig([['inst', 'i:sub']], 1);
  w.z.set({ touch: false });
  w.g('down', 0.5);
  assert.equal(w.ev[0].prog, undefined);
  w.g('up', 0.5);
  w.g('down', 0.5, 0.5, { ctl: 'L', id: 'm' });
  assert.ok(w.ev.at(-1).prog);
});
test('uszkodzony zapis i gotowe układy dają poprawną siatkę', () => {
  assert.equal(completeZones({ cols: 99, rows: 'x', cells: [{ kind: 'zle' }] }).cells.length, 4);
  for (const p of ZONE_PRESETS) assert.equal(p.cells.length, p.cols * p.rows, p.id);
  const c = completeZones({ cols: 3, rows: 2 });
  assert.equal(zoneAt(c, 0, 1), 0);
  assert.equal(zoneAt(c, 1, 0), 5);
  assert.equal(zoneAt(c, 0.5, 0.2), 4);
});
