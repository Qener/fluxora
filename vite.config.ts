import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(process.env.FLUXORA_VERSION ?? pkg.version) },
  worker: { format: 'es' },
  build: { target: 'chrome100', sourcemap: true, chunkSizeWarningLimit: 900 }
});
