import type { Session } from '@supabase/supabase-js';

import { AppError, toAppError } from '@/errors';
import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';

import type { SignInInput, SignUpInput } from '../schemas/auth-schemas';
import type { AuthEvent, AuthSession, SignUpResult, SocialProvider } from '../types';

/** Accès aux données d'authentification. Toutes les erreurs sont des AppError. */
export interface AuthRepository {
  getSession(): Promise<AuthSession | null>;
  onAuthStateChange(listener: (event: AuthEvent, session: AuthSession | null) => void): () => void;
  signInWithPassword(input: SignInInput): Promise<void>;
  signUp(input: SignUpInput, emailRedirectTo: string): Promise<SignUpResult>;
  signInWithIdToken(provider: SocialProvider, idToken: string, nonce?: string): Promise<void>;
  signOut(): Promise<void>;
  sendPasswordReset(email: string, redirectTo: string): Promise<void>;
  exchangeCodeForSession(code: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  isUsernameAvailable(username: string): Promise<boolean>;
}

export function toAuthSession(session: Session | null): AuthSession | null {
  if (!session) {
    return null;
  }
  return { userId: session.user.id, email: session.user.email ?? null };
}

/** Exécute un appel Supabase et convertit toute erreur en AppError. */
async function run<R extends { data: unknown; error: unknown }>(
  operation: () => PromiseLike<R>,
): Promise<R['data']> {
  let result: R;
  try {
    result = await operation();
  } catch (error) {
    throw toAppError(error);
  }
  if (result.error) {
    throw toAppError(result.error);
  }
  return result.data;
}

export function createAuthRepository(getClient: () => AppSupabaseClient): AuthRepository {
  return {
    async getSession() {
      const data = await run(() => getClient().auth.getSession());
      return toAuthSession(data.session);
    },

    onAuthStateChange(listener) {
      const { data } = getClient().auth.onAuthStateChange((event, session) => {
        listener(event as AuthEvent, toAuthSession(session));
      });
      return () => data.subscription.unsubscribe();
    },

    async signInWithPassword({ email, password }) {
      await run(() => getClient().auth.signInWithPassword({ email, password }));
    },

    async signUp({ email, password, username, displayName }, emailRedirectTo) {
      const data = await run(() =>
        getClient().auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo,
            // Lu par le trigger handle_new_user pour créer le profil.
            data: { username, display_name: displayName },
          },
        }),
      );
      // Si l'adresse est déjà utilisée, Supabase renvoie volontairement un
      // utilisateur factice sans identité (anti-énumération) : on affiche le même
      // message « vérifiez vos e-mails » que pour une inscription normale.
      return { needsEmailConfirmation: data.session === null };
    },

    async signInWithIdToken(provider, idToken, nonce) {
      await run(() => getClient().auth.signInWithIdToken({ provider, token: idToken, nonce }));
    },

    async signOut() {
      // scope « local » : ne déconnecte que cet appareil.
      await run(async () => ({
        data: null,
        ...(await getClient().auth.signOut({ scope: 'local' })),
      }));
    },

    async sendPasswordReset(email, redirectTo) {
      await run(() => getClient().auth.resetPasswordForEmail(email, { redirectTo }));
    },

    async exchangeCodeForSession(code) {
      await run(() => getClient().auth.exchangeCodeForSession(code));
    },

    async updatePassword(password) {
      await run(() => getClient().auth.updateUser({ password }));
    },

    async isUsernameAvailable(username) {
      const available = await run(() =>
        getClient().rpc('is_username_available', { candidate: username }),
      );
      if (typeof available !== 'boolean') {
        throw new AppError('unknown');
      }
      return available;
    },
  };
}

/** Instance par défaut, branchée sur le client Supabase de l'application. */
export const authRepository: AuthRepository = createAuthRepository(getSupabase);
