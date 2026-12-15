// Nakłada kod i zasoby FLUXORA na projekt wygenerowany przez „npx cap add android".
// Folder android/ powstaje przy każdej kompilacji, więc nie trzeba trzymać go w repozytorium.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const main = 'android/app/src/main';
if (!existsSync(main)) throw Error('Najpierw uruchom: npx cap add android');

const java = join(main, 'java/pl/karlbyte/sonicflow');
mkdirSync(java, { recursive: true });
cpSync('native/android/java', java, { recursive: true });

// własna ikona i ekran startowy zamiast obrazków z szablonu
const res = join(main, 'res');
for (const dir of readdirSync(res)) rmSync(join(res, dir, 'splash.png'), { force: true });
cpSync('native/android/res', res, { recursive: true });

const manifest = join(main, 'AndroidManifest.xml');
let xml = readFileSync(manifest, 'utf8');
if (!xml.includes('hardwareAccelerated')) {
  if (!xml.includes('<application')) throw Error('Nieznany układ AndroidManifest.xml');
  xml = xml.replace(
    '<application',
    '<application\n        android:hardwareAccelerated="true"\n        android:appCategory="audio"'
  );
  writeFileSync(manifest, xml);
}

// Mikrofon służy wyłącznie do nagrywania własnych sampli. System pyta o zgodę przy pierwszym użyciu.
for (const name of ['RECORD_AUDIO', 'MODIFY_AUDIO_SETTINGS'])
  if (!xml.includes(`android.permission.${name}"`))
    xml = xml.replace('</manifest>', `    <uses-permission android:name="android.permission.${name}" />\n</manifest>`);
if (!xml.includes('android.hardware.microphone'))
  xml = xml.replace(
    '</manifest>',
    '    <uses-feature android:name="android.hardware.microphone" android:required="false" />\n</manifest>'
  );
writeFileSync(manifest, xml);

const gradle = join('android/app/build.gradle');
const build = readFileSync(gradle, 'utf8');
const mark = '// --- Sonic Flow ---';
writeFileSync(
  gradle,
  build.split(mark)[0].trimEnd() + `\n\n${mark}\n` + readFileSync('native/android/sonic.gradle', 'utf8')
);
console.log('Projekt Android gotowy.');
