import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createAuthRepository } from './auth-repository';

function createFakeClient() {
  const auth = {
    getSession: jest.fn(),
    onAuthStateChange: jest.fn(),
    signInWithPassword: jest.fn(),
    signUp: jest.fn(),
    signInWithIdToken: jest.fn(),
    signOut: jest.fn(),
    resetPasswordForEmail: jest.fn(),
    exchangeCodeForSession: jest.fn(),
    updateUser: jest.fn(),
  };
  const rpc = jest.fn();
  const client = { auth, rpc } as unknown as AppSupabaseClient;
  return { client, auth, rpc };
}

const session = { user: { id: 'user-1', email: 'lea@example.com' } };

describe('AuthRepository (Supabase)', () => {
  it('convertit la session Supabase en session applicative', async () => {
    const { client, auth } = createFakeClient();
    auth.getSession.mockResolvedValue({ data: { session }, error: null });
    const repo = createAuthRepository(() => client);
    await expect(repo.getSession()).resolves.toEqual({
      userId: 'user-1',
      email: 'lea@example.com',
    });
  });

  it('traduit les erreurs de connexion', async () => {
    const { client, auth } = createFakeClient();
    auth.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' },
    });
    const repo = createAuthRepository(() => client);
    await expect(
      repo.signInWithPassword({ email: 'lea@example.com', password: 'faux' }),
    ).rejects.toMatchObject({ code: 'invalid_credentials' });
  });

  it('traduit les erreurs réseau levées par le client', async () => {
    const { client, auth } = createFakeClient();
    auth.signInWithPassword.mockRejectedValue(new TypeError('Network request failed'));
    const repo = createAuthRepository(() => client);
    await expect(
      repo.signInWithPassword({ email: 'lea@example.com', password: 'x' }),
    ).rejects.toMatchObject({ code: 'network' });
  });

  it('transmet pseudo et nom au trigger de création du profil', async () => {
    const { client, auth } = createFakeClient();
    auth.signUp.mockResolvedValue({ data: { user: {}, session: null }, error: null });
    const repo = createAuthRepository(() => client);
    const result = await repo.signUp(
      {
        displayName: 'Léa',
        username: 'lea',
        email: 'lea@example.com',
        password: 'motdepasse1',
        passwordConfirmation: 'motdepasse1',
      },
      'amigomap-dev://auth/callback',
    );
    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'lea@example.com',
      password: 'motdepasse1',
      options: {
        emailRedirectTo: 'amigomap-dev://auth/callback',
        data: { username: 'lea', display_name: 'Léa' },
      },
    });
    expect(result).toEqual({ needsEmailConfirmation: true });
  });

  it('ne déconnecte que l’appareil courant', async () => {
    const { client, auth } = createFakeClient();
    auth.signOut.mockResolvedValue({ error: null });
    await createAuthRepository(() => client).signOut();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('vérifie la disponibilité d’un pseudo via RPC', async () => {
    const { client, rpc } = createFakeClient();
    rpc.mockResolvedValue({ data: false, error: null });
    await expect(createAuthRepository(() => client).isUsernameAvailable('lea')).resolves.toBe(
      false,
    );
    expect(rpc).toHaveBeenCalledWith('is_username_available', { candidate: 'lea' });
  });

  it('relaie les changements de session et permet de se désabonner', () => {
    const { client, auth } = createFakeClient();
    const unsubscribe = jest.fn();
    let emit: (event: string, s: unknown) => void = () => undefined;
    auth.onAuthStateChange.mockImplementation((cb) => {
      emit = cb;
      return { data: { subscription: { unsubscribe } } };
    });
    const listener = jest.fn();
    const stop = createAuthRepository(() => client).onAuthStateChange(listener);
    emit('SIGNED_IN', session);
    emit('SIGNED_OUT', null);
    expect(listener).toHaveBeenNthCalledWith(1, 'SIGNED_IN', {
      userId: 'user-1',
      email: 'lea@example.com',
    });
    expect(listener).toHaveBeenNthCalledWith(2, 'SIGNED_OUT', null);
    stop();
    expect(unsubscribe).toHaveBeenCalled();
  });
});
