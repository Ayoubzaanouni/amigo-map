import { AppError, isAppError, type AppErrorCode } from './app-error';

/**
 * Codes d'erreur renvoyés par Supabase Auth (GoTrue) et PostgREST/PostgreSQL,
 * traduits en codes applicatifs. Référence :
 * https://supabase.com/docs/guides/auth/debugging/error-codes
 */
const AUTH_CODE_MAP: Record<string, AppErrorCode> = {
  invalid_credentials: 'invalid_credentials',
  email_not_confirmed: 'email_not_confirmed',
  user_already_exists: 'email_taken',
  email_exists: 'email_taken',
  weak_password: 'weak_password',
  same_password: 'same_password',
  over_email_send_rate_limit: 'rate_limited',
  over_request_rate_limit: 'rate_limited',
  over_sms_send_rate_limit: 'rate_limited',
  session_expired: 'session_expired',
  session_not_found: 'session_expired',
  refresh_token_not_found: 'session_expired',
  refresh_token_already_used: 'session_expired',
  bad_code_verifier: 'invalid_link',
  flow_state_expired: 'invalid_link',
  flow_state_not_found: 'invalid_link',
  otp_expired: 'invalid_link',
  validation_failed: 'validation',
};

const POSTGRES_CODE_MAP: Record<string, AppErrorCode> = {
  '42501': 'permission_denied', // insufficient_privilege (RLS / GRANT)
  PGRST301: 'session_expired', // JWT expiré
  PGRST116: 'not_found', // .single() sans résultat
  '23514': 'validation', // check_violation
  '22001': 'validation', // string_data_right_truncation
  P0429: 'rate_limited', // limite applicative (ex. demande de nouvelles trop fréquente)
};

interface ErrorLike {
  code?: unknown;
  status?: unknown;
  message?: unknown;
  name?: unknown;
}

function asErrorLike(error: unknown): ErrorLike | null {
  return typeof error === 'object' && error !== null ? (error as ErrorLike) : null;
}

function isNetworkError(e: ErrorLike): boolean {
  const message = typeof e.message === 'string' ? e.message.toLowerCase() : '';
  return (
    e.name === 'AuthRetryableFetchError' ||
    message.includes('network request failed') ||
    message.includes('failed to fetch')
  );
}

/** Convertit n'importe quelle erreur en AppError (point unique de traduction). */
export function toAppError(error: unknown): AppError {
  if (isAppError(error)) {
    return error;
  }
  const e = asErrorLike(error);
  if (!e) {
    return new AppError('unknown', { cause: error });
  }
  if (isNetworkError(e)) {
    return new AppError('network', { cause: error });
  }
  if (typeof e.code === 'string') {
    const mapped = AUTH_CODE_MAP[e.code] ?? POSTGRES_CODE_MAP[e.code];
    if (mapped) {
      return new AppError(mapped, { cause: error });
    }
    // Violation d'unicité sur le pseudo (profiles_username_key).
    if (e.code === '23505' && typeof e.message === 'string' && e.message.includes('username')) {
      return new AppError('username_taken', { cause: error });
    }
  }
  if (e.status === 429) {
    return new AppError('rate_limited', { cause: error });
  }
  return new AppError('unknown', { cause: error });
}
