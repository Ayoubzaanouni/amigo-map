import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createStatusRepository } from './status-repository';

describe('statusRepository', () => {
  it('publie un statut nettoyé et renvoie le nombre d’amis prévenus', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: 2, error: null });
    const repo = createStatusRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    const notified = await repo.set({
      emoji: ' 🍻 ',
      text: '  ',
      expiresAt: '2026-12-12T22:59:00Z',
      notifyFriends: true,
    });
    expect(notified).toBe(2);
    expect(rpc).toHaveBeenCalledWith('set_my_status', {
      p_emoji: '🍻',
      p_text: '',
      p_expires_at: '2026-12-12T22:59:00Z',
      p_notify_friends: true,
    });
  });

  it('convertit les statuts des relations', async () => {
    const rpc = jest.fn().mockResolvedValue({
      data: [
        {
          user_id: 'u1',
          username: 'lea',
          display_name: 'Léa',
          avatar_path: null,
          emoji: '🎉',
          text: 'Partante',
          expires_at: '2026-12-12T22:59:00Z',
          updated_at: '2026-12-12T18:00:00Z',
        },
      ],
      error: null,
    });
    const repo = createStatusRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    expect(await repo.list()).toEqual([
      {
        userId: 'u1',
        username: 'lea',
        displayName: 'Léa',
        avatarUrl: null,
        emoji: '🎉',
        text: 'Partante',
        expiresAt: '2026-12-12T22:59:00Z',
        updatedAt: '2026-12-12T18:00:00Z',
      },
    ]);
  });
});
