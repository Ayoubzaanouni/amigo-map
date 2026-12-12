import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { usePreferencesStore } from '@/store/preferences-store';

import { fetchAvailableUpdate, updatesSupported } from '../repositories/update-repository';
import { shouldAutoCheck } from '../services/update-logic';

export const updateKeys = { latest: ['app-update', 'latest'] as const };

/**
 * Mise à jour disponible. Vérification automatique au plus toutes les 6 h ;
 * `refetch()` force une vérification (bouton du profil).
 */
export function useAppUpdate() {
  const lastCheckedAt = usePreferencesStore((s) => s.lastUpdateCheckAt);
  const setLastCheckedAt = usePreferencesStore((s) => s.setLastUpdateCheckAt);
  // Décision prise une fois à l'ouverture : évite de revérifier à chaque rendu.
  const [autoCheck] = useState(() => updatesSupported && shouldAutoCheck(lastCheckedAt));
  return useQuery({
    queryKey: updateKeys.latest,
    queryFn: async () => {
      const update = await fetchAvailableUpdate();
      setLastCheckedAt(Date.now());
      return update;
    },
    enabled: autoCheck,
    staleTime: Infinity,
    retry: false,
  });
}
