import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createEventItemsRepository } from './event-items-repository';

describe('eventItemsRepository', () => {
  it('ajoute un élément nettoyé', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: 'i1', error: null });
    const repo = createEventItemsRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    await expect(repo.add('e1', ' Chips ', true)).resolves.toBe('i1');
    expect(rpc).toHaveBeenCalledWith('add_event_item', {
      p_event_id: 'e1',
      p_label: 'Chips',
      p_assign_to_me: true,
    });
  });

  it('convertit la liste', async () => {
    const rpc = jest.fn().mockResolvedValue({
      data: [
        {
          id: 'i1',
          label: 'Chips',
          created_by: 'a',
          assigned_to: 'b',
          assigned_name: 'Bruno',
          assigned_avatar_path: null,
          done: false,
          created_at: '2026-12-12T10:00:00Z',
        },
      ],
      error: null,
    });
    const repo = createEventItemsRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    expect(await repo.list('e1')).toEqual([
      {
        id: 'i1',
        label: 'Chips',
        createdBy: 'a',
        assignedTo: 'b',
        assignedName: 'Bruno',
        assignedAvatarUrl: null,
        done: false,
        createdAt: '2026-12-12T10:00:00Z',
      },
    ]);
  });
});
