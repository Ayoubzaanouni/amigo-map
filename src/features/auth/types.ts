/** Session vue par l'application (indépendante de Supabase). */
export interface AuthSession {
  userId: string;
  email: string | null;
}

export type AuthStatus = 'loading' | 'signedIn' | 'signedOut';

export type AuthEvent =
  | 'INITIAL_SESSION'
  | 'SIGNED_IN'
  | 'SIGNED_OUT'
  | 'TOKEN_REFRESHED'
  | 'USER_UPDATED'
  | 'PASSWORD_RECOVERY'
  | 'MFA_CHALLENGE_VERIFIED';

export type SocialProvider = 'google' | 'apple';

export interface SignUpResult {
  /** true : un e-mail de confirmation a été envoyé (aucune session ouverte). */
  needsEmailConfirmation: boolean;
}
