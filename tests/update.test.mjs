import assert from 'node:assert/strict';
import test from 'node:test';
import { newest, parse, Updates } from '../src/engine/update.ts';

const rel = (tag, ver, pre, extra = {}) => ({
  tag_name: tag,
  name: 'FLUXORA ' + ver,
  prerelease: pre,
  draft: false,
  html_url: 'https://github.com/Qener/fluxora/releases/tag/' + tag,
  body: '## Co nowego\n\n- Pierwsza zmiana\n- [Link](https://x) w tekście\n\nKoniec',
  assets: [
    {
      name: `FLUXORA-${ver}.apk`,
      browser_download_url: `https://github.com/Qener/fluxora/releases/download/${tag}/FLUXORA-${ver}.apk`,
      size: 2e6,
      digest: 'sha256:abc'
    }
  ],
  ...extra
});
const LIST = [
  rel('beta-16', '0.11.1.16', true),
  rel('test-13', '0.10.1.13', false),
  rel('test-12', '0.10.0.12', false)
];
test('wydania z GitHuba: numer, wersja, suma i opis zmian', () => {
  const [b] = parse(LIST);
  assert.deepEqual(
    [b.code, b.version, b.beta, b.sha256, b.notes],
    [16, '0.11.1', true, 'abc', 'Pierwsza zmiana\nLink w tekście']
  );
  assert.deepEqual(parse([{ tag_name: 'v1', assets: [] }, null, rel('beta-9', '1.0.0.9', true, { draft: true })]), []);
  assert.deepEqual(parse('zepsute'), []);
});
test('wybór: tylko nowsze, wersje próbne na życzenie', () => {
  const l = parse(LIST);
  assert.equal(newest(l, 12, false).code, 13);
  assert.equal(newest(l, 12, true).code, 16);
  assert.equal(newest(l, 16, true), null);
  assert.equal(newest(l, 13, false), null);
});
test('sprawdzanie: raz na dobę, błędy po polsku, wyłączenie działa', async () => {
  const m = new Map();
  const store = { get: (k, d) => m.get(k) ?? d, set: (k, v) => !!m.set(k, v) };
  let calls = 0;
  const ok = async () => (calls++, { ok: true, json: async () => LIST });
  const u = new Updates(store, 14, true, ok);
  assert.equal((await u.quiet(1e12)).code, 16);
  assert.equal(u.state, 'found');
  assert.equal(await u.quiet(1e12 + 3600e3), null);
  assert.equal(calls, 1);
  u.set({ auto: false });
  assert.equal(await new Updates(store, 14, true, ok).quiet(2e12), null);
  const off = new Updates(store, 14, true, async () => {
    throw new TypeError('x');
  });
  await off.check();
  assert.deepEqual([off.state, off.error], ['error', 'Brak połączenia z internetem']);
  const busy = new Updates(store, 14, true, async () => ({ ok: false, status: 403 }));
  await busy.check();
  assert.match(busy.error, /odmawia/);
});
