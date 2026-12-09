import { bearerToken, errorResponse, json } from '../_shared/http.ts';

/** Version du format d'export : à incrémenter si la structure change. */
export const EXPORT_FORMAT_VERSION = 1;

export interface ExportDataDeps {
  getUserId(accessToken: string): Promise<string | null>;
  /** Rassemble toutes les données de l'utilisateur (une clé par domaine). */
  collect(accessToken: string, userId: string): Promise<Record<string, unknown>>;
  now(): Date;
}

/**
 * Export des données personnelles (droit d'accès et à la portabilité, RGPD
 * art. 15 et 20). Chaque phase du projet ajoute ses données dans `collect`.
 */
export function createExportDataHandler(deps: ExportDataDeps) {
  return async (req: Request): Promise<Response> => {
    if (req.method !== 'POST') {
      return errorResponse('method_not_allowed', 405);
    }
    const token = bearerToken(req.headers.get('Authorization'));
    const userId = token ? await deps.getUserId(token) : null;
    if (!token || !userId) {
      return errorResponse('unauthorized', 401);
    }
    try {
      const data = await deps.collect(token, userId);
      return json({
        format_version: EXPORT_FORMAT_VERSION,
        exported_at: deps.now().toISOString(),
        user_id: userId,
        ...data,
      });
    } catch (error) {
      console.error('export-data failed', { userId, error: String(error) });
      return errorResponse('internal_error', 500);
    }
  };
}
