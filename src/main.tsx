import '@fontsource/michroma/latin-400.css';
import '@fontsource/sora/latin-400.css';
import '@fontsource/sora/latin-ext-400.css';
import '@fontsource/sora/latin-600.css';
import '@fontsource/sora/latin-ext-600.css';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App.tsx';
import { AppController } from './ui/controller.ts';

const app = new AppController(
  document.querySelector<HTMLCanvasElement>('#cv')!,
  document.querySelector<HTMLElement>('#stage')!
);
createRoot(document.querySelector('#ui')!).render(<App app={app} />);

// Wołane przez MainActivity po naciśnięciu „wstecz".
declare global {
  interface Window {
    sonicBack?: () => boolean;
    SONIC?: AppController;
  }
}
window.sonicBack = () => app.back();
if (import.meta.env.DEV) window.SONIC = app;
