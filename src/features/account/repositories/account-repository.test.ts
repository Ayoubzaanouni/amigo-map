import { FunctionsHttpError } from '@supabase/supabase-js';

import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createAccountRepository, DELETE_ACCOUNT_CONFIRMATION } from './account-repository';

function clientWith(invoke: jest.Mock) {
  return { functions: { invoke } } as unknown as AppSupabaseClient;
}

describe('AccountRepository', () => {
  it('envoie la phrase de confirmation attendue par la fonction serveur', async () => {
    const invoke = jest.fn().mockResolvedValue({ data: { deleted: true }, error: null });
    await createAccountRepository(() => clientWith(invoke)).deleteMyAccount();
    expect(invoke).toHaveBeenCalledWith('delete-account', {
      method: 'POST',
      body: { confirmation: DELETE_ACCOUNT_CONFIRMATION },
    });
    expect(DELETE_ACCOUNT_CONFIRMATION).toBe('DELETE_MY_ACCOUNT');
  });

  it('signale une session expirée (401)', async () => {
    const error = new FunctionsHttpError(new Response(null, { status: 401 }));
    const invoke = jest.fn().mockResolvedValue({ data: null, error });
    await expect(
      createAccountRepository(() => clientWith(invoke)).deleteMyAccount(),
    ).rejects.toMatchObject({ code: 'session_expired' });
  });

  it('refuse une réponse inattendue', async () => {
    const invoke = jest.fn().mockResolvedValue({ data: {}, error: null });
    await expect(
      createAccountRepository(() => clientWith(invoke)).deleteMyAccount(),
    ).rejects.toMatchObject({ code: 'unknown' });
  });

  it('renvoie les données exportées', async () => {
    const invoke = jest.fn().mockResolvedValue({ data: { format_version: 1 }, error: null });
    await expect(createAccountRepository(() => clientWith(invoke)).exportMyData()).resolves.toEqual(
      { format_version: 1 },
    );
  });
});
