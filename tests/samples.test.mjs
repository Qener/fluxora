import test from 'node:test';
import assert from 'node:assert/strict';
import { Library } from '../src/engine/library/index.ts';
import { cutSample, detectRoot, makeSample, MAX_SECONDS, PREFIX, SampleBank, SAMPLES } from '../src/engine/samples.ts';
import { SettingsManager } from '../src/engine/settings.ts';

const SR = 44100;
const tone = (f, sec, shape = (p) => Math.sin(p)) =>
  Float32Array.from({ length: SR * sec }, (_, i) => 0.5 * shape((2 * Math.PI * f * i) / SR));
const memory = () => ({ get: (k, d) => d, set: () => true });

test('wykrywa nutę sinusa, piły i głosu z formantami, a szum uznaje za dźwięk bez nuty', () => {
  for (const f of [55, 110, 196, 261.63, 440, 880]) {
    const want = 69 + 12 * Math.log2(f / 440);
    const saw = (p) => [1, 2, 3, 4, 5].reduce((a, k) => a + Math.sin(p * k) / k, 0) / 2;
    const voice = (p) => 0.3 * Math.sin(p) + 0.8 * Math.sin(2 * p) + 0.5 * Math.sin(3 * p);
    for (const [name, sh] of Object.entries({ sinus: undefined, saw, voice })) {
      const got = detectRoot(tone(f, 0.8, sh), SR);
      assert.ok(got !== null && Math.abs(got - want) < 0.2, `${name} ${f} Hz: ${got} zamiast ${want}`);
    }
  }
  assert.equal(
    detectRoot(
      Float32Array.from({ length: SR }, () => Math.random() - 0.5),
      SR
    ),
    null
  );
});
test('wczytany sampel traci ciszę z brzegów, ma wyrównany poziom i limit długości', () => {
  const d = new Float32Array(SR * 3);
  d.set(
    tone(220, 1).map((v) => v * 0.1),
    SR
  );
  const s = makeSample('Test', [d, d], SR);
  assert.ok(Math.abs(s.data.length / SR - 1) < 0.05, String(s.data.length / SR));
  assert.ok(Math.abs(Math.max(...s.data.slice(0, 5000)) - 0.95) < 0.02);
  assert.throws(() => makeSample('Cisza', [new Float32Array(SR)], SR));
  assert.ok(makeSample('Długi', [tone(110, 40)], SR).data.length <= SR * MAX_SECONDS);
});
test('wycinek, odwrócenie i pętla nie trzaskają', () => {
  const s = makeSample('T', [tone(200, 1, (p) => Math.sin(p) * (1 + p / 2000))], SR);
  const a = cutSample(s, { smS: 0.25, smE: 0.75, smL: false, smV: false });
  assert.ok(Math.abs(a.length / s.data.length - 0.5) < 0.01);
  assert.ok(Math.abs(a[0]) < 0.001 && Math.abs(a.at(-1)) < 0.001);
  const r = cutSample(s, { smS: 0.25, smE: 0.75, smL: false, smV: true });
  assert.ok(Math.abs(r[1000] - a[a.length - 1001]) < 1e-6);
  const l = cutSample(s, { smS: 0.1, smE: 0.613, smL: true, smV: false });
  assert.ok(Math.abs(l[0] - l.at(-1)) < 0.06, 'złącze pętli: ' + Math.abs(l[0] - l.at(-1)));
  assert.ok(cutSample(s, { smS: 0.9, smE: 0.1, smL: false, smV: false }).length > 0);
});
test('sampel działa jak instrument i wraca z pliku sesji bez zmian', async () => {
  const s = makeSample('Pies', [tone(300, 0.5)], SR);
  SAMPLES.map.set(s.id, s);
  const S = new SettingsManager(memory(), new Library(memory()));
  S.solo(PREFIX + s.id);
  assert.equal(S.title(), 'Pies');
  assert.equal(S.state.patch.eng, 'sample');
  assert.equal(S.state.patch.smp, s.id);
  S.set('patch.smS', 0.2);
  assert.equal(S.original('patch.smS'), 0);
  const other = new SampleBank();
  await other.unpack(s.id, SAMPLES.pack(s.id));
  const t = other.map.get(s.id);
  assert.equal(t.name, 'Pies');
  assert.equal(t.data.length, s.data.length);
  assert.ok(t.data.every((v, i) => Math.abs(v - s.data[i]) < 1e-4));
  SAMPLES.map.delete(s.id);
});
