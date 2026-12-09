import { AppError } from '@/errors';

/**
 * Paramètres reçus dans un lien d'authentification (confirmation d'e-mail,
 * réinitialisation du mot de passe). Avec le flux PKCE, Supabase redirige vers
 * l'app avec `?code=…` ou, en cas d'échec, `?error=…&error_code=…`.
 */
export type AuthCallbackParams = Record<string, string | string[] | undefined>;

export type AuthCallbackResult =
  { kind: 'code'; code: string } | { kind: 'error'; error: AppError };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseAuthCallback(params: AuthCallbackParams): AuthCallbackResult {
  const errorCode = first(params.error_code) ?? first(params.error);
  if (errorCode) {
    const code =
      errorCode === 'otp_expired' || errorCode === 'access_denied' ? 'invalid_link' : 'unknown';
    return { kind: 'error', error: new AppError(code) };
  }
  const code = first(params.code);
  if (!code) {
    return { kind: 'error', error: new AppError('invalid_link') };
  }
  return { kind: 'code', code };
}
