import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createProfileRepository } from './profile-repository';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'new-file' }));

const row = {
  id: 'u1',
  username: 'lea',
  display_name: 'Léa',
  first_name: null,
  last_name: null,
  bio: null,
  avatar_path: 'u1/old.jpg',
  profile_visibility: 'private' as const,
};

/** Faux client Supabase : enregistre les appels, renvoie des réponses programmées. */
function createFakeClient(responses: { select?: unknown; update?: unknown; upload?: unknown }) {
  const calls: { update?: unknown; uploadPath?: string; removed: string[][] } = { removed: [] };
  const query = (result: unknown) => {
    const builder = {
      select: () => builder,
      eq: () => builder,
      single: () => Promise.resolve(result),
    };
    return builder;
  };
  const client = {
    from: () => ({
      select: () => query(responses.select),
      update: (values: unknown) => {
        calls.update = values;
        return query(responses.update);
      },
    }),
    storage: {
      from: () => ({
        getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn/${path}` } }),
        upload: (path: string) => {
          calls.uploadPath = path;
          return Promise.resolve(responses.upload ?? { data: { path }, error: null });
        },
        remove: (paths: string[]) => {
          calls.removed.push(paths);
          return Promise.resolve({ data: [], error: null });
        },
      }),
    },
  } as unknown as AppSupabaseClient;
  return { client, calls };
}

const image = { bytes: new ArrayBuffer(8), contentType: 'image/jpeg' as const };

describe('ProfileRepository (Supabase)', () => {
  it('convertit la ligne en profil avec URL publique de l’avatar', async () => {
    const { client } = createFakeClient({ select: { data: row, error: null } });
    const profile = await createProfileRepository(() => client).getProfile('u1');
    expect(profile).toMatchObject({
      username: 'lea',
      displayName: 'Léa',
      avatarUrl: 'https://cdn/u1/old.jpg',
      visibility: 'private',
    });
  });

  it('envoie uniquement les colonnes modifiables', async () => {
    const { client, calls } = createFakeClient({ update: { data: row, error: null } });
    await createProfileRepository(() => client).updateProfile('u1', {
      username: 'lea',
      displayName: 'Léa',
      firstName: 'Léa',
      lastName: null,
      bio: null,
      visibility: 'public',
    });
    expect(calls.update).toEqual({
      username: 'lea',
      display_name: 'Léa',
      first_name: 'Léa',
      last_name: null,
      bio: null,
      profile_visibility: 'public',
    });
  });

  it('traduit un pseudo déjà pris', async () => {
    const { client } = createFakeClient({
      update: {
        data: null,
        error: {
          code: '23505',
          message: 'duplicate key value violates unique constraint "profiles_username_key"',
        },
      },
    });
    await expect(
      createProfileRepository(() => client).updateProfile('u1', {
        username: 'bruno',
        displayName: 'Léa',
        firstName: null,
        lastName: null,
        bio: null,
        visibility: 'private',
      }),
    ).rejects.toMatchObject({ code: 'username_taken' });
  });

  it('remplace l’avatar puis supprime l’ancien fichier', async () => {
    const { client, calls } = createFakeClient({
      select: { data: row, error: null },
      update: { data: { ...row, avatar_path: 'u1/new-file.jpg' }, error: null },
    });
    const profile = await createProfileRepository(() => client).replaceAvatar('u1', image);
    expect(calls.uploadPath).toBe('u1/new-file.jpg');
    expect(calls.update).toEqual({ avatar_path: 'u1/new-file.jpg' });
    expect(calls.removed).toEqual([['u1/old.jpg']]);
    expect(profile.avatarUrl).toBe('https://cdn/u1/new-file.jpg');
  });

  it('supprime le nouveau fichier si la mise à jour du profil échoue', async () => {
    const { client, calls } = createFakeClient({
      select: { data: row, error: null },
      update: { data: null, error: { code: '42501', message: 'permission denied' } },
    });
    await expect(
      createProfileRepository(() => client).replaceAvatar('u1', image),
    ).rejects.toMatchObject({ code: 'permission_denied' });
    expect(calls.removed).toEqual([['u1/new-file.jpg']]);
  });

  it('refuse de supprimer un avatar inexistant', async () => {
    const { client } = createFakeClient({
      select: { data: { ...row, avatar_path: null }, error: null },
    });
    await expect(createProfileRepository(() => client).removeAvatar('u1')).rejects.toMatchObject({
      code: 'not_found',
    });
  });
});
