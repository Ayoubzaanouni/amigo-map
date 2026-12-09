import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createFriendsRepository } from './friends-repository';

jest.mock('@/lib/supabase/storage', () => ({ publicStorageUrl: () => null }));

const clientWith = (data: unknown) =>
  ({ rpc: jest.fn().mockResolvedValue({ data, error: null }) }) as unknown as AppSupabaseClient & {
    rpc: jest.Mock;
  };

describe('FriendsRepository', () => {
  it('distingue amis, demandes reçues et envoyées', async () => {
    const client = clientWith([
      {
        user_id: 'a',
        username: 'a',
        display_name: 'A',
        avatar_path: null,
        status: 'accepted',
        direction: 'mutual',
        created_at: '',
      },
      {
        user_id: 'b',
        username: 'b',
        display_name: 'B',
        avatar_path: null,
        status: 'pending',
        direction: 'incoming',
        created_at: '',
      },
    ]);
    const list = await createFriendsRepository(() => client).listFriendships();
    expect(list.map((f) => [f.userId, f.direction])).toEqual([
      ['a', 'mutual'],
      ['b', 'incoming'],
    ]);
  });

  it('renvoie null si aucun pseudo ne correspond', async () => {
    const client = clientWith([]);
    await expect(createFriendsRepository(() => client).findByUsername(' lea ')).resolves.toBeNull();
    expect(client.rpc).toHaveBeenCalledWith('find_profile_by_username', { search_username: 'lea' });
  });

  it('rejette un statut inattendu', async () => {
    const client = clientWith('weird');
    await expect(createFriendsRepository(() => client).sendRequest('x')).rejects.toMatchObject({
      code: 'unknown',
    });
  });
});
