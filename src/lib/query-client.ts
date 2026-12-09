import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

import { isAppError } from '@/errors';

/**
 * Client TanStack Query partagé.
 * - Pas de nouvel essai pour les erreurs « métier » (droits, validation…).
 * - Rafraîchissement des requêtes au retour de l'app au premier plan.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (failureCount, error) => {
          if (isAppError(error) && error.code !== 'network') {
            return false;
          }
          return failureCount < 2;
        },
      },
      mutations: { retry: false },
    },
  });
}

export function registerAppFocusManager(): () => void {
  if (Platform.OS === 'web') {
    return () => undefined;
  }
  const subscription = AppState.addEventListener('change', (status) => {
    focusManager.setFocused(status === 'active');
  });
  return () => subscription.remove();
}
