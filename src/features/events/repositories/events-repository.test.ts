import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createEventsRepository } from './events-repository';

jest.mock('@/lib/supabase/storage', () => ({ publicStorageUrl: () => null }));

const input = {
  title: 'Resto',
  description: null,
  place: { name: 'Chez Paul', address: null, lat: null, lng: null },
  startsAt: new Date('2026-12-20T19:00:00Z'),
  endsAt: null,
  extraInfo: null,
};

describe('EventsRepository', () => {
  it('crée une sortie pour tout un groupe', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: 'e1', error: null });
    const repo = createEventsRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    await expect(
      repo.createEvent(input, { recipientIds: [], groupId: 'g1', wholeGroup: true }),
    ).resolves.toBe('e1');
    expect(rpc).toHaveBeenCalledWith('create_event', {
      p_title: 'Resto',
      p_starts_at: '2026-12-20T19:00:00.000Z',
      p_description: undefined,
      p_place_name: 'Chez Paul',
      p_address: undefined,
      p_lat: undefined,
      p_lng: undefined,
      p_ends_at: undefined,
      p_extra_info: undefined,
      p_group_id: 'g1',
      p_invitee_ids: [],
      p_invite_whole_group: true,
    });
  });

  it('convertit le résumé d’une sortie', async () => {
    const rpc = jest.fn().mockResolvedValue({
      data: [
        {
          id: 'e1',
          title: 'Resto',
          place_name: 'Chez Paul',
          address: null,
          lat: null,
          lng: null,
          starts_at: '2026-12-20T19:00:00Z',
          ends_at: null,
          status: 'cancelled',
          organizer_id: 'o',
          organizer_name: 'Alice',
          organizer_avatar_path: null,
          group_id: null,
          group_name: null,
          group_color: null,
          my_status: 'maybe',
          accepted_count: 2,
          maybe_count: 1,
          declined_count: 0,
          pending_count: 3,
        },
      ],
      error: null,
    });
    const [event] = await createEventsRepository(
      () => ({ rpc }) as unknown as AppSupabaseClient,
    ).listMyEvents(false);
    expect(event).toMatchObject({
      cancelled: true,
      myStatus: 'maybe',
      counts: { accepted: 2, maybe: 1, declined: 0, pending: 3 },
    });
  });
});
