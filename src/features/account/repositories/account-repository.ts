import { FunctionsHttpError } from '@supabase/supabase-js';

import { AppError, toAppError } from '@/errors';
import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';

/** Doit correspondre à DELETE_CONFIRMATION (supabase/functions/delete-account/handler.ts). */
export const DELETE_ACCOUNT_CONFIRMATION = 'DELETE_MY_ACCOUNT';

export interface AccountRepository {
  /** Export JSON de toutes les données de l'utilisateur (RGPD art. 15 et 20). */
  exportMyData(): Promise<unknown>;
  /** Suppression définitive du compte et des données (RGPD art. 17). */
  deleteMyAccount(): Promise<void>;
}

async function toFunctionError(error: unknown): Promise<AppError> {
  if (error instanceof FunctionsHttpError) {
    const status = (error.context as Response | undefined)?.status;
    if (status === 401) {
      return new AppError('session_expired', { cause: error });
    }
    if (status === 403) {
      return new AppError('permission_denied', {
        userMessage: 'Ce compte de démonstration ne peut pas être supprimé.',
        cause: error,
      });
    }
    if (status === 429) {
      return new AppError('rate_limited', { cause: error });
    }
  }
  return toAppError(error);
}

export function createAccountRepository(getClient: () => AppSupabaseClient): AccountRepository {
  return {
    async exportMyData() {
      const { data, error } = await getClient().functions.invoke('export-data', { method: 'POST' });
      if (error) {
        throw await toFunctionError(error);
      }
      return data;
    },

    async deleteMyAccount() {
      const { data, error } = await getClient().functions.invoke<{ deleted: boolean }>(
        'delete-account',
        { method: 'POST', body: { confirmation: DELETE_ACCOUNT_CONFIRMATION } },
      );
      if (error) {
        throw await toFunctionError(error);
      }
      if (!data?.deleted) {
        throw new AppError('unknown');
      }
    },
  };
}

export const accountRepository: AccountRepository = createAccountRepository(getSupabase);
