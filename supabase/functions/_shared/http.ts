/** Réponses HTTP JSON homogènes pour toutes les Edge Functions. */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export type ErrorCode =
  | 'method_not_allowed'
  | 'unauthorized'
  | 'confirmation_required'
  | 'account_locked'
  | 'internal_error';

export function errorResponse(code: ErrorCode, status: number): Response {
  return json({ error: code }, status);
}

/** Extrait le jeton « Bearer » de l'en-tête Authorization. */
export function bearerToken(authorization: string | null): string | null {
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}
