import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createModerationRepository } from './moderation-repository';

jest.mock('@/lib/supabase/storage', () => ({ publicStorageUrl: () => null }));

describe('ModerationRepository', () => {
  it('signale un message avec ses précisions nettoyées', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: 'r1', error: null });
    await createModerationRepository(() => ({ rpc }) as unknown as AppSupabaseClient).report({
      userId: 'u2',
      reason: 'harassment',
      details: '  insultes  ',
      messageId: 'm1',
    });
    expect(rpc).toHaveBeenCalledWith('report_user', {
      p_user_id: 'u2',
      p_reason: 'harassment',
      p_details: 'insultes',
      p_message_id: 'm1',
    });
  });

  it('bloque puis liste les personnes bloquées', async () => {
    const rpc = jest
      .fn()
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({
        data: [
          {
            user_id: 'u2',
            username: 'troll',
            display_name: 'Troll',
            avatar_path: null,
            blocked_at: '',
          },
        ],
        error: null,
      });
    const repo = createModerationRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    await repo.block('u2');
    expect(rpc).toHaveBeenCalledWith('block_user', { p_user_id: 'u2' });
    await expect(repo.listBlocked()).resolves.toEqual([
      { userId: 'u2', username: 'troll', displayName: 'Troll', avatarUrl: null },
    ]);
  });
});
