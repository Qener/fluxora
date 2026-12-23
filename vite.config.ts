import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(process.env.FLUXORA_VERSION ?? pkg.version),
    __APP_BETA__: JSON.stringify((process.env.GITHUB_REF_NAME ?? '').startsWith('feature/'))
  },
  worker: { format: 'es' },
  build: { target: 'chrome87', sourcemap: true, chunkSizeWarningLimit: 900 }
});
