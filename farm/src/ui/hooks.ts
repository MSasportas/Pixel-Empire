import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { StoreSnapshot } from '../application/store';
import type { GameController, UiState } from './controller';

export const ControllerContext = createContext<GameController | null>(null);

export function useController(): GameController {
  const c = useContext(ControllerContext);
  if (!c) throw new Error('No game controller');
  return c;
}

export function useUi(): UiState {
  const c = useController();
  return useSyncExternalStore(c.subscribe, c.getSnapshot);
}

export function useFarm(): StoreSnapshot {
  const c = useController();
  return useSyncExternalStore(
    (fn) => c.store.subscribe(fn),
    () => c.store.snapshot,
  );
}

/** Current time, refreshed once a second (for timers in tooltips and the market). */
export function useNow(clockNow: () => number): number {
  const [now, setNow] = useState(clockNow);
  useEffect(() => {
    const t = setInterval(() => setNow(clockNow()), 1000);
    return () => clearInterval(t);
  }, [clockNow]);
  return now;
}

export { formatDuration, fmt } from './format';
