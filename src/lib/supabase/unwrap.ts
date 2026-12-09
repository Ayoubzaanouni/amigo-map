import { toAppError } from '@/errors';

/**
 * Exécute un appel Supabase ({ data, error }) et renvoie `data`, ou lève une
 * AppError. Point unique de conversion des erreurs pour les repositories.
 */
export async function unwrap<R extends { data: unknown; error: unknown }>(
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
