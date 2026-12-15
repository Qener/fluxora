import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { BASE_FX, BASE_LAYER, BASE_PATCH, BASE_PERF, BASE_VIS } from '../src/engine/sound.ts';
import { ENGINES, HELP } from '../src/help/content.ts';
import { GLOSSARY } from '../src/help/manual.ts';
import { CHOICES, ENGINE_PARAMS, FEATURES, format, GROUPS, PARAMS, parse } from '../src/ui/params.ts';

const ids = [...Object.keys(PARAMS), ...Object.keys(CHOICES), ...Object.keys(FEATURES)];

test('każdy parametr, wybór i funkcja ma wpis pomocy, i nie ma wpisów osieroconych', () => {
  assert.deepEqual(Object.keys(HELP).sort(), [...new Set(ids)].sort());
  for (const id of ids) {
    const e = HELP[id];
    for (const k of ['d', 'fx', 'ex']) assert.ok(e[k]?.length > 8, `${id}.${k}`);
    if (id in PARAMS) for (const k of ['lo', 'hi', 'range', 'with']) assert.ok(e[k]?.length > 4, `${id}.${k}`);
  }
});
test('każda technika syntezy ma opis i własne parametry', () => {
  for (const [id] of CHOICES['patch.eng'].options) {
    assert.ok(ENGINES[id], id);
    assert.ok(ENGINE_PARAMS[id].length >= 3, id);
  }
});
test('każdy parametr z pomocy istnieje w silniku', () => {
  const base = { patch: BASE_PATCH, layer: BASE_LAYER, perf: BASE_PERF, fx: BASE_FX, vis: BASE_VIS };
  for (const id of ids) {
    const [a, b] = id.split('.');
    if (base[a]) assert.ok(b in base[a], id);
  }
});
test('każda liczba w silniku ma suwak albo jest świadomie ukryta', () => {
  const hidden = [
    'patch.smp',
    'patch.smR',
    'patch.gain',
    'patch.mx',
    'layer.inst',
    'layer.name',
    'layer.patch',
    'layer.mute',
    'vis.pal',
    'vis.bg'
  ];
  for (const [a, o] of Object.entries({
    patch: BASE_PATCH,
    layer: BASE_LAYER,
    perf: BASE_PERF,
    fx: BASE_FX,
    vis: BASE_VIS
  }))
    for (const b of Object.keys(o)) assert.ok(ids.includes(`${a}.${b}`) || hidden.includes(`${a}.${b}`), `${a}.${b}`);
});
test('wszystkie grupy kontrolek odwołują się do istniejących identyfikatorów', () => {
  for (const id of [...Object.values(GROUPS).flat(), ...Object.values(ENGINE_PARAMS).flat()])
    assert.ok(ids.includes(id), id);
});
test('wpisana wartość wraca jako ta sama liczba', () => {
  for (const id of Object.keys(PARAMS)) {
    const { min, max } = PARAMS[id];
    for (const u of [0, 0.3, 0.7, 1]) {
      const v = min + u * (max - min);
      const back = parse(id, format(id, v));
      assert.ok(back !== null && format(id, back) === format(id, v), `${id}: ${format(id, v)} → ${back}`);
    }
    assert.equal(parse(id, 'abc'), null);
    assert.ok(parse(id, '999999') <= max && parse(id, '-999999') >= min, id);
  }
});
test('słownik nie powtarza haseł, a ikony pomocy w kodzie wskazują istniejące wpisy', () => {
  assert.equal(new Set(GLOSSARY.map(([t]) => t)).size, GLOSSARY.length);
  assert.ok(GLOSSARY.length >= 40);
  const dir = new URL('../src/ui/', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.tsx')))
    for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(
      /(?:topic|<Switch[^>]*? id|<Field[^>]*? id)="([^"]+)"/g
    ))
      assert.ok(m[1] in HELP, `${f}: ${m[1]}`);
});
