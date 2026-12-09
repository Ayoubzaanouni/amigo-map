import { useSyncExternalStore } from 'react';

interface PersistApi {
  hasHydrated: () => boolean;
  onFinishHydration: (listener: () => void) => () => void;
}

/**
 * Indique si un store Zustand persisté a fini de relire ses données sur l'appareil.
 * Évite d'afficher un thème (ou un état) incorrect pendant une fraction de seconde.
 */
export function useStoreHydrated(store: { persist: PersistApi }): boolean {
  return useSyncExternalStore(
    (listener) => store.persist.onFinishHydration(listener),
    () => store.persist.hasHydrated(),
    () => false,
  );
}
