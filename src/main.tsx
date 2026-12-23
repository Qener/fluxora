import './platform/compat.ts';
import '@fontsource/sora/latin-400.css';
import '@fontsource/sora/latin-ext-400.css';
import '@fontsource/sora/latin-600.css';
import '@fontsource/sora/latin-ext-600.css';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App.tsx';
import { prepare, tv } from './platform/native.ts';
import { slideRows } from './ui/drag.ts';
import { AppController } from './ui/controller.ts';

// Wołane przez MainActivity po naciśnięciu „wstecz".
declare global {
  interface Window {
    fluxoraBack?: () => boolean;
    FLUXORA?: AppController;
  }
}
void prepare().then(() => {
  document.body.classList.toggle('tv', tv);
  slideRows(document);
  const app = new AppController(
    document.querySelector<HTMLCanvasElement>('#cv')!,
    document.querySelector<HTMLElement>('#stage')!,
    tv
  );
  createRoot(document.querySelector('#ui')!).render(<App app={app} />);
  window.fluxoraBack = () => app.back();
  if (import.meta.env.DEV) window.FLUXORA = app;
});
