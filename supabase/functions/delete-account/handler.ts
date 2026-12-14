import { bearerToken, errorResponse, json } from '../_shared/http.ts';

/** Phrase de confirmation exigée dans le corps de la requête (évite un appel accidentel). */
export const DELETE_CONFIRMATION = 'DELETE_MY_ACCOUNT';

export interface DeleteAccountDeps {
  getUserId(accessToken: string): Promise<string | null>;
  /** Compte de démonstration partagé (public.locked_accounts) : jamais supprimé. */
  isLocked(userId: string): Promise<boolean>;
  buckets: readonly string[];
  listUserFiles(bucket: string, userId: string): Promise<string[]>;
  removeFiles(bucket: string, paths: string[]): Promise<void>;
  /** Supprime auth.users → suppression en cascade de toutes les données liées. */
  deleteUser(userId: string): Promise<void>;
}

/**
 * Suppression définitive du compte (droit à l'effacement, RGPD art. 17).
 * 1. authentifie l'appelant ; 2. exige la confirmation explicite ;
 * 3. supprime ses fichiers ; 4. supprime l'utilisateur (cascade SQL).
 */
export function createDeleteAccountHandler(deps: DeleteAccountDeps) {
  return async (req: Request): Promise<Response> => {
    if (req.method !== 'POST') {
      return errorResponse('method_not_allowed', 405);
    }
    const token = bearerToken(req.headers.get('Authorization'));
    const userId = token ? await deps.getUserId(token) : null;
    if (!userId) {
      return errorResponse('unauthorized', 401);
    }
    const body = await req.json().catch(() => null);
    if (body?.confirmation !== DELETE_CONFIRMATION) {
      return errorResponse('confirmation_required', 400);
    }

    try {
      // Vérifié avant de toucher aux fichiers : rien n'est effacé.
      if (await deps.isLocked(userId)) {
        return errorResponse('account_locked', 403);
      }
      for (const bucket of deps.buckets) {
        const paths = await deps.listUserFiles(bucket, userId);
        if (paths.length > 0) {
          await deps.removeFiles(bucket, paths);
        }
      }
      await deps.deleteUser(userId);
    } catch (error) {
      // Journalise l'incident sans donnée personnelle (ni e-mail ni contenu).
      console.error('delete-account failed', { userId, error: String(error) });
      return errorResponse('internal_error', 500);
    }
    return json({ deleted: true });
  };
}
