// Nakłada kod i zasoby FLUXORA na projekt wygenerowany przez „npx cap add android".
// Folder android/ powstaje przy każdej kompilacji, więc nie trzeba trzymać go w repozytorium.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const main = 'android/app/src/main';
if (!existsSync(main)) throw Error('Najpierw uruchom: npx cap add android');

const java = join(main, 'java/pl/karlbyte/fluxora');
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

// Aktualizacja z poziomu aplikacji: pobrany APK otwiera systemowy instalator.
for (const name of ['INTERNET', 'REQUEST_INSTALL_PACKAGES'])
  if (!xml.includes(`android.permission.${name}"`))
    xml = xml.replace('</manifest>', `    <uses-permission android:name="android.permission.${name}" />\n</manifest>`);
if (!xml.includes('.UpdateFileProvider'))
  xml = xml.replace(
    '</application>',
    `    <provider
            android:name=".UpdateFileProvider"
            android:authorities="\${applicationId}.updates"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/fluxora_updates" />
        </provider>
    </application>`
  );

// Mikrofon służy wyłącznie do nagrywania własnych sampli. System pyta o zgodę przy pierwszym użyciu.
for (const name of ['RECORD_AUDIO', 'MODIFY_AUDIO_SETTINGS'])
  if (!xml.includes(`android.permission.${name}"`))
    xml = xml.replace('</manifest>', `    <uses-permission android:name="android.permission.${name}" />\n</manifest>`);
if (!xml.includes('android.hardware.microphone'))
  xml = xml.replace(
    '</manifest>',
    '    <uses-feature android:name="android.hardware.microphone" android:required="false" />\n</manifest>'
  );

// Przedni aparat śledzi dłoń w trybie „Graj dłonią”. Obraz nie opuszcza telefonu, a zgoda pojawia się przy pierwszym użyciu.
if (!xml.includes('android.permission.CAMERA"'))
  xml = xml.replace(
    '</manifest>',
    `    <uses-permission android:name="android.permission.CAMERA" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.camera.front" android:required="false" />
    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />
</manifest>`
  );

// Kontrolery ruchu przez Bluetooth LE. Aplikacja nie ustala położenia, stąd neverForLocation; zgoda na lokalizację
// dotyczy tylko Androida 11 i starszych, gdzie system wymaga jej do samego skanowania.
const BLE = `    <uses-feature android:name="android.hardware.bluetooth_le" android:required="false" />
    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" />
    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" android:maxSdkVersion="30" />
    <uses-feature android:name="android.hardware.location" android:required="false" />
    <uses-feature android:name="android.hardware.location.gps" android:required="false" />
`;
if (!xml.includes('BLUETOOTH_SCAN')) xml = xml.replace('</manifest>', BLE + '</manifest>');

// Android TV i Google TV: ikona na ekranie głównym telewizora i obsługa bez dotyku.
if (!xml.includes('LEANBACK_LAUNCHER')) {
  const launcher = /<category android:name="android\.intent\.category\.LAUNCHER"\s*\/>/;
  if (!launcher.test(xml)) throw Error('Brak wpisu LAUNCHER w AndroidManifest.xml');
  xml = xml
    .replace(
      launcher,
      (m) => `${m}\n                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />`
    )
    .replace('<application', '<application\n        android:banner="@drawable/fluxora_banner"')
    .replace(
      '</manifest>',
      `    <uses-feature android:name="android.software.leanback" android:required="false" />
    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />
</manifest>`
    );
}
writeFileSync(manifest, xml);

const gradle = join('android/app/build.gradle');
const build = readFileSync(gradle, 'utf8');
const mark = '// --- FLUXORA ---';
writeFileSync(
  gradle,
  build.split(mark)[0].trimEnd() + `\n\n${mark}\n` + readFileSync('native/android/fluxora.gradle', 'utf8')
);
console.log('Projekt Android gotowy.');
