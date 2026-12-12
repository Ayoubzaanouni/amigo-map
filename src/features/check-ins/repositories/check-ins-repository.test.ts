import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createCheckInsRepository } from './check-ins-repository';

jest.mock('@/lib/supabase/storage', () => ({ publicStorageUrl: () => null }));

describe('CheckInsRepository', () => {
  it('n’envoie la position que si elle est jointe', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: 'ci-1', error: null });
    const repo = createCheckInsRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    await repo.send({
      kind: 'arrived',
      recipientIds: ['b'],
      groupId: null,
      message: null,
      placeLabel: 'Maison',
      position: null,
    });
    expect(rpc).toHaveBeenCalledWith('send_check_in', {
      p_kind: 'arrived',
      p_recipient_ids: ['b'],
      p_group_id: undefined,
      p_message: undefined,
      p_place_label: 'Maison',
      p_lat: undefined,
      p_lng: undefined,
      p_accuracy_m: undefined,
    });
  });
});
