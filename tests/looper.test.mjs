import assert from 'node:assert/strict';
import test from 'node:test';
import { Looper } from '../src/engine/looper.ts';

function setup() {
  const sent = [];
  const transport = { beat: 0, origin: 0, clock: () => 0, resync() {}, beatAt: () => transport.beat, timeAt: () => 0 };
  const core = { transport, settings: { state: { metro: false } }, audio: null, input: (e) => sent.push(e) };
  const loop = new Looper(core);
  const prog = { perf: { gate: false }, layers: [] };
  const g = (type) => loop.capture({ type, id: 'a', x: 0.5, y: 0.5, speed: 0, swirl: 0, press: 0, prog, src: 'live' });
  const record = () => {
    loop.toggle();
    g('down');
    transport.beat = 1;
    g('up');
    transport.beat = 3.9;
    loop.toggle();
  };
  return { loop, core, sent, transport, g, record };
}

test('Ten sam przycisk wyłącza i włącza gotową pętlę', () => {
  const { loop, transport, record, sent } = setup();
  record();
  assert.equal(loop.state, 'play');
  assert.equal(loop.len, 4);
  loop.toggle();
  assert.equal(loop.state, 'stop');
  sent.length = 0;
  transport.beat = 20;
  loop.tick();
  assert.equal(sent.length, 0, 'wyłączona pętla milczy');
  assert.equal(loop.layers.length, 1, 'i niczego nie traci');
  loop.toggle();
  assert.equal(loop.state, 'play');
  loop.tick();
  assert.equal(sent[0]?.type, 'down', 'włączona zaczyna od początku');
});
test('Dogrywanie, anulowanie warstwy i usuwanie', () => {
  const { loop, record, g } = setup();
  record();
  loop.toggle();
  loop.dub();
  assert.equal(loop.state, 'over');
  g('down');
  loop.cancel();
  assert.equal(loop.state, 'play');
  assert.equal(loop.layers.length, 1);
  loop.dub();
  g('down');
  g('up');
  loop.toggle();
  assert.equal(loop.layers.length, 2);
  loop.remove(1);
  loop.remove(0);
  assert.equal(loop.state, 'empty');
});
test('Anulowanie przed pierwszym dotykiem i w trakcie pierwszej warstwy', () => {
  const { loop, g } = setup();
  loop.toggle();
  loop.toggle();
  assert.equal(loop.state, 'empty');
  loop.toggle();
  g('down');
  loop.cancel();
  assert.equal(loop.state, 'empty');
});
