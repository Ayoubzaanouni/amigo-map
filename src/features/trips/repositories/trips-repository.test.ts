import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createTripsRepository } from './trips-repository';

describe('tripsRepository', () => {
  it('démarre un trajet', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: 't1', error: null });
    const repo = createTripsRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    await expect(
      repo.start({
        recipientIds: ['u2'],
        groupId: null,
        destinationLabel: ' Maison ',
        destLat: 48.86,
        destLng: 2.35,
        expectedMinutes: 20,
      }),
    ).resolves.toBe('t1');
    expect(rpc).toHaveBeenCalledWith('start_trip', {
      p_recipient_ids: ['u2'],
      p_group_id: undefined,
      p_destination_label: 'Maison',
      p_dest_lat: 48.86,
      p_dest_lng: 2.35,
      p_expected_minutes: 20,
    });
  });

  it('convertit les trajets', async () => {
    const rpc = jest.fn().mockResolvedValue({
      data: [
        {
          id: 't1',
          owner_id: 'u1',
          display_name: 'Léa',
          avatar_path: null,
          is_mine: false,
          destination_label: 'Maison',
          dest_lat: 48.86,
          dest_lng: 2.35,
          started_at: '2026-12-14T22:00:00Z',
          expected_arrival_at: '2026-12-14T22:40:00Z',
          remaining_m: 1200,
          position_at: '2026-12-14T22:10:00Z',
        },
      ],
      error: null,
    });
    const repo = createTripsRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    const [trip] = await repo.list();
    expect(trip).toMatchObject({ id: 't1', displayName: 'Léa', remainingM: 1200, isMine: false });
  });
});
