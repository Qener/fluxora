// Składa aplikację w jeden plik HTML dla artefaktu Claude (podgląd bez instalowania APK).
// Ten sam kod co w aplikacji na telefon; zmienia się tylko warstwa platformy: src/platform/claude.ts.
// Użycie: node tools/artifact.mjs <folder wyjściowy> [--dev]. Wymaga pakietu esbuild.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] ?? join(root, 'dist-artifact'));
const dev = process.argv.includes('--dev');
const modules = process.env.FLUXORA_MODULES ?? join(root, 'node_modules');
const esbuild = createRequire(join(modules, 'x.js'))('esbuild');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const swap = {
  name: 'platform',
  setup(b) {
    b.onResolve({ filter: /platform\/native\.ts$/ }, () => ({ path: join(root, 'src/platform/claude.ts') }));
    b.onResolve({ filter: /^@fontsource/ }, (a) => ({ path: a.path, namespace: 'font' }));
    b.onLoad({ filter: /.*/, namespace: 'font' }, () => ({ contents: '', loader: 'css' }));
  }
};
const r = await esbuild.build({
  entryPoints: [join(root, 'src/main.tsx')],
  bundle: true,
  write: false,
  minify: !dev,
  format: 'esm',
  target: 'chrome87',
  outdir: out,
  loader: { '.webp': 'dataurl' },
  jsx: 'automatic',
  nodePaths: [modules],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_BETA__: 'false',
    'import.meta.env.DEV': String(dev),
    'process.env.NODE_ENV': '"production"'
  },
  plugins: [swap]
});
const text = (ext) => r.outputFiles.find((f) => f.path.endsWith(ext)).text;
const fonts = 'https://fonts.googleapis.com/css2?family=Sora:wght@400;600&display=swap';
const about =
  'FLUXORA zamienia telefon w instrument: dotykasz ekranu, a pod palcami płyną dźwięk i kolory. 140 instrumentów, warstwy, efekty, skale, losowanie brzmień, pętle, studio nagrań i pomoc po polsku. Theremin, syntezator, symulacja płynu, fluid simulation, generative art.';
const html = readFileSync(join(root, 'index.html'), 'utf8')
  .replace(
    '</title>',
    `</title>\n    <meta name="claude:search" content="${about}" />\n    <link rel="stylesheet" href="${fonts}" />`
  )
  .replace('</head>', () => `<style>${text('.css')}</style>\n  </head>`)
  .replace(
    /<script type="module" src="[^"]*"><\/script>/,
    () => `<script type="module">${text('.js').replace(/<\/script/g, '<\\/script')}</script>`
  );
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), html);
const { PCM_WORKLET } = await import('../src/engine/recording/audio-recorder.ts');
writeFileSync(join(out, 'pcm-worklet.js'), PCM_WORKLET);
// śledzenie dłoni: wątek, MediaPipe i model obok strony; nazwy czyta src/platform/claude.ts
const hand = join(out, 'hand');
mkdirSync(hand, { recursive: true });
await esbuild.build({
  entryPoints: [join(root, 'src/hand/worker.ts')],
  bundle: true,
  minify: !dev,
  format: 'esm',
  target: 'chrome100',
  outfile: join(hand, 'worker.js'),
  nodePaths: [modules]
});
const wasm = join(modules, '@mediapipe/tasks-vision/wasm/vision_wasm_module_internal');
copyFileSync(wasm + '.js', join(hand, 'loader.js'));
copyFileSync(wasm + '.wasm', join(hand, 'vision.wasm'));
writeFileSync(join(hand, 'model.txt'), readFileSync(join(root, 'src/assets/hand_landmarker.task')).toString('base64'));
console.log(`${out}: ${Math.round(html.length / 1024)} kB`);
