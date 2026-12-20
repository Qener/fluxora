import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { Device } from '../src/engine/device.ts';
import { RemotePoint, score } from '../src/ui/remote.ts';

const notes = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
function rig() {
  const w = { ev: [], t: 0 };
  w.p = new RemotePoint(
    (g) => w.ev.push(g),
    () => notes
  );
  w.run = (ms) => {
    for (const end = w.t + ms; w.t < end; ) w.p.tick((w.t += 16));
  };
  w.run(32);
  return w;
}
test('pilot: strzałka to jedna nuta, przytrzymanie to płynny ruch do najbliższej nuty', () => {
  const w = rig();
  w.p.arrow('right', true, w.t);
  w.run(100);
  w.p.arrow('right', false, w.t);
  w.run(300);
  assert.ok(Math.abs(w.p.x - 0.6) < 1e-3, 'x ' + w.p.x);
  assert.equal(w.ev.length, 0, 'bez OK nic nie gra');
  w.p.arrow('right', true, w.t);
  w.run(900);
  w.p.arrow('right', false, w.t);
  w.run(300);
  assert.ok(w.p.x > 0.69 && notes.some((n) => Math.abs(n - w.p.x) < 1e-3), 'x ' + w.p.x);
  for (let i = 0; i < 20; i++) {
    w.p.arrow('left', true, w.t);
    w.run(40);
    w.p.arrow('left', false, w.t);
  }
  w.run(400);
  assert.ok(Math.abs(w.p.x - 0.1) < 1e-3, 'nie wychodzi poza ekran');
});
test('pilot: krótkie OK zostawia nutę, drugie ją gasi, a długie działa jak przytrzymanie', () => {
  const w = rig();
  w.p.ok(true, 0);
  w.p.ok(false, 120);
  assert.ok(w.p.on);
  w.p.arrow('up', true, w.t);
  w.run(60);
  w.p.arrow('up', false, w.t);
  w.run(200);
  assert.ok(w.ev.some((e) => e.type === 'move' && e.y > 0.65));
  w.p.ok(true, 1000);
  w.p.ok(false, 1100);
  assert.equal(w.p.on, false);
  assert.equal(w.ev.at(-1).type, 'up');
  w.p.ok(true, 2000);
  w.p.ok(false, 2600);
  assert.equal(w.p.on, false, 'długie przytrzymanie kończy nutę po puszczeniu');
  const open = new Set();
  for (const e of w.ev) e.type === 'up' ? open.delete(e.id) : open.add(e.id);
  assert.equal(open.size, 0);
});
test('zaznaczenie wybiera najbliższy element w stronę strzałki', () => {
  const box = (x, y, w = 100, h = 40) => ({ left: x, top: y, right: x + w, bottom: y + h });
  const a = box(100, 100);
  assert.ok(score(a, box(100, 150), 'down') < score(a, box(250, 150), 'down'));
  assert.ok(score(a, box(220, 100), 'right') < score(a, box(220, 160), 'right'));
  assert.equal(score(a, box(100, 20), 'down'), Infinity);
  assert.equal(score(a, box(0, 0, 90, 40), 'right'), Infinity);
});
test('najlżejszy obraz: zapamiętany, a po spokojnych uruchomieniach próbuje wrócić', () => {
  const m = new Map([['device', { audio: 0, visual: 0, top: 1, bench: 0.5, clean: 0, crashes: 0, hurt: true }]]);
  const store = { get: (k, d) => structuredClone(m.get(k) ?? d), set: (k, v) => !!m.set(k, structuredClone(v)) };
  const d = new Device(store);
  assert.equal(d.nano, false);
  d.slowVisual();
  assert.equal(d.nano, true);
  for (let i = 0; i < 2; i++) assert.equal(new Device(store).nano, true);
  const back = new Device(store);
  assert.deepEqual([back.nano, back.visual], [false, 0]);
});
test('projekt Android: ikona telewizora, baner i brak wymogu dotyku, także po drugim uruchomieniu', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fluxora-'));
  const main = join(dir, 'android/app/src/main');
  mkdirSync(join(main, 'res/drawable'), { recursive: true });
  cpSync('native', join(dir, 'native'), { recursive: true });
  writeFileSync(join(dir, 'android/app/build.gradle'), 'android {}\n');
  writeFileSync(
    join(main, 'AndroidManifest.xml'),
    `<?xml version="1.0"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
    <application android:label="x">
        <activity android:name=".MainActivity">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>`
  );
  for (let i = 0; i < 2; i++) execFileSync(process.execPath, [resolve('scripts/android.mjs')], { cwd: dir });
  const xml = readFileSync(join(main, 'AndroidManifest.xml'), 'utf8');
  for (const s of [
    'LEANBACK_LAUNCHER',
    'android:banner="@drawable/fluxora_banner"',
    'android.hardware.touchscreen',
    'android.permission.INTERNET"',
    'REQUEST_INSTALL_PACKAGES',
    '.UpdateFileProvider',
    '${applicationId}.updates'
  ])
    assert.equal(xml.split(s).length, 2, s + ' dokładnie raz');
  assert.ok(existsSync(join(main, 'res/drawable-xhdpi/fluxora_banner.png')));
});
test('style nie używają funkcji, których nie zna starszy WebView', async () => {
  const { readdirSync } = await import('node:fs');
  for (const f of readdirSync('src/styles'))
    assert.doesNotMatch(readFileSync('src/styles/' + f, 'utf8'), /color-mix|:has\(|@container|\bdvh\b/, f);
});
