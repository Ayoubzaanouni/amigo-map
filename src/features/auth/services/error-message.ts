import { toAppError } from '@/errors';

/**
 * Message à afficher pour une erreur d'action utilisateur, ou null si rien ne
 * doit être affiché (ex. l'utilisateur a lui-même annulé la connexion Google).
 */
export function getActionErrorMessage(error: unknown): string | null {
  if (!error) {
    return null;
  }
  const appError = toAppError(error);
  return appError.code === 'cancelled' ? null : appError.userMessage;
}
