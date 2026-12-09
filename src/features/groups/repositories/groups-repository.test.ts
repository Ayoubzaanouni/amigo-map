import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createGroupsRepository } from './groups-repository';

jest.mock('@/lib/supabase/storage', () => ({
  publicStorageUrl: (bucket: string, path: string | null) =>
    path ? `https://cdn/${bucket}/${path}` : null,
}));

function fakeClient(rpcResults: Record<string, unknown>, files: string[] = []) {
  const calls: string[] = [];
  const client = {
    rpc: jest.fn((name: string) => {
      calls.push(`rpc:${name}`);
      return Promise.resolve({ data: rpcResults[name] ?? null, error: null });
    }),
    storage: {
      from: () => ({
        list: () => Promise.resolve({ data: files.map((name) => ({ name })), error: null }),
        remove: (paths: string[]) => {
          calls.push(`remove:${paths.join(',')}`);
          return Promise.resolve({ data: [], error: null });
        },
      }),
    },
  } as unknown as AppSupabaseClient;
  return { client, calls };
}

describe('GroupsRepository', () => {
  it('convertit mes groupes avec rôle et URL d’image', async () => {
    const { client } = fakeClient({
      list_my_groups: [
        {
          id: 'g1',
          name: 'Paris',
          description: null,
          color: '#208AEF',
          avatar_path: 'g1/a.jpg',
          my_role: 'owner',
          member_count: 3,
          created_at: '',
        },
      ],
    });
    const [group] = await createGroupsRepository(() => client).listMyGroups();
    expect(group).toEqual({
      id: 'g1',
      name: 'Paris',
      description: null,
      color: '#208AEF',
      avatarPath: 'g1/a.jpg',
      avatarUrl: 'https://cdn/group-images/g1/a.jpg',
      myRole: 'owner',
      memberCount: 3,
    });
  });

  it('supprime les images du groupe AVANT le groupe (la RLS bloquerait après)', async () => {
    const { client, calls } = fakeClient({}, ['a.jpg', 'b.jpg']);
    await createGroupsRepository(() => client).deleteGroup('g1');
    expect(calls).toEqual(['remove:g1/a.jpg,g1/b.jpg', 'rpc:delete_group']);
  });

  it('traduit un refus du serveur', async () => {
    const client = {
      rpc: () =>
        Promise.resolve({
          data: null,
          error: { code: '42501', message: 'only admins can invite' },
        }),
    } as unknown as AppSupabaseClient;
    await expect(createGroupsRepository(() => client).invite('g1', 'u2')).rejects.toMatchObject({
      code: 'permission_denied',
    });
  });
});
