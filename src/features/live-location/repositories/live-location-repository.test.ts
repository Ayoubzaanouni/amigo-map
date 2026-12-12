import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createLiveLocationRepository } from './live-location-repository';

jest.mock('@/lib/supabase/storage', () => ({ publicStorageUrl: () => null }));

describe('LiveLocationRepository', () => {
  it('démarre un partage de groupe sans durée (jusqu’à l’arrêt)', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: 'share-1', error: null });
    const repo = createLiveLocationRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    await expect(
      repo.startShare({ recipientIds: [], groupId: 'g1', duration: null }),
    ).resolves.toBe('share-1');
    expect(rpc).toHaveBeenCalledWith('start_location_share', {
      p_recipient_ids: [],
      p_group_id: 'g1',
      p_duration_minutes: undefined,
    });
  });

  it('indique quand le serveur refuse la position (plus de partage actif)', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: false, error: null });
    const repo = createLiveLocationRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    await expect(
      repo.pushPosition({
        lat: 1,
        lng: 2,
        accuracyM: 10,
        heading: null,
        speed: null,
        recordedAt: '2026-12-09T10:00:00Z',
        batteryLevel: 54,
        batteryCharging: false,
      }),
    ).resolves.toBe(false);
  });

  it('se désabonne du canal temps réel', () => {
    const channel = { on: jest.fn().mockReturnThis(), subscribe: jest.fn().mockReturnThis() };
    const removeChannel = jest.fn();
    const client = {
      channel: jest.fn(() => channel),
      removeChannel,
    } as unknown as AppSupabaseClient;
    const unsubscribe = createLiveLocationRepository(() => client).subscribe(() => undefined);
    expect(channel.on).toHaveBeenCalledWith(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'live_positions' },
      expect.any(Function),
    );
    unsubscribe();
    expect(removeChannel).toHaveBeenCalledWith(channel);
  });
});
