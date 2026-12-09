import { create } from 'zustand';

import type { AuthSession, AuthStatus } from './types';

interface SessionState {
  status: AuthStatus;
  session: AuthSession | null;
  setSession: (session: AuthSession | null) => void;
}

/**
 * Session courante (mémoire uniquement : la persistance chiffrée est gérée par
 * le client Supabase). Alimentée par `useAuthListener`.
 */
export const useSessionStore = create<SessionState>()((set) => ({
  status: 'loading',
  session: null,
  setSession: (session) => set({ session, status: session ? 'signedIn' : 'signedOut' }),
}));

/** Identifiant de l'utilisateur connecté ; lève une erreur hors session (bug). */
export function useCurrentUserId(): string {
  const userId = useSessionStore((s) => s.session?.userId);
  if (!userId) {
    throw new Error('useCurrentUserId appelé sans utilisateur connecté.');
  }
  return userId;
}
