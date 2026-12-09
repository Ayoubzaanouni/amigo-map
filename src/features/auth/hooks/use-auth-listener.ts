import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { authRepository, type AuthRepository } from '../repositories/auth-repository';
import { useSessionStore } from '../session-store';

/**
 * Synchronise le store de session avec Supabase Auth : session restaurée au
 * démarrage, connexions, déconnexions, rafraîchissements de jeton.
 * À monter une seule fois, dans le layout racine.
 */
export function useAuthListener(repository: AuthRepository = authRepository) {
  const setSession = useSessionStore((s) => s.setSession);
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;

    repository
      .getSession()
      .then((session) => active && setSession(session))
      .catch(() => active && setSession(null));

    const unsubscribe = repository.onAuthStateChange((event, session) => {
      setSession(session);
      if (event === 'SIGNED_OUT') {
        // Aucune donnée d'un compte ne doit rester en cache après déconnexion.
        queryClient.clear();
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [repository, setSession, queryClient]);
}
