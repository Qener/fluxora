import { createContext, useContext, useEffect, useReducer } from 'react';
import type { AppController } from './controller.ts';

export const AppContext = createContext<AppController | null>(null);

/** Zwraca sterownik i odświeża komponent po każdej zmianie stanu. */
export function useApp(): AppController {
  const app = useContext(AppContext);
  if (!app) throw Error('Brak AppContext');
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => app.listen('change', refresh), [app]);
  return app;
}
/** Wywołuje funkcję w każdej klatce, bez renderowania Reacta. */
export function useFrame(app: AppController, f: () => void) {
  useEffect(() => app.listen('frame', f));
}
