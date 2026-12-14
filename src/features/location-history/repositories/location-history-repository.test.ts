import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createLocationHistoryRepository } from './location-history-repository';

describe('locationHistoryRepository', () => {
  it('active l’historique avec ses réglages', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: null, error: null });
    const repo = createLocationHistoryRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    await repo.saveSettings({ retentionDays: 7, shareTrail: true });
    expect(rpc).toHaveBeenCalledWith('set_location_history', {
      p_enabled: true,
      p_retention_days: 7,
      p_share_trail: true,
    });
  });

  it('le désactive', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: null, error: null });
    const repo = createLocationHistoryRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    await repo.saveSettings(null);
    expect(rpc).toHaveBeenCalledWith('set_location_history', { p_enabled: false });
  });

  it('convertit les points', async () => {
    const rpc = jest.fn().mockResolvedValue({
      data: [
        {
          id: 3,
          lat: 48.85,
          lng: 2.35,
          accuracy_m: 12,
          arrived_at: '2026-12-14T08:00:00Z',
          left_at: '2026-12-14T09:00:00Z',
        },
      ],
      error: null,
    });
    const repo = createLocationHistoryRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    const points = await repo.list('u1', '2026-12-14T00:00:00Z', '2026-12-15T00:00:00Z');
    expect(rpc).toHaveBeenCalledWith('list_location_history', {
      p_user_id: 'u1',
      p_from: '2026-12-14T00:00:00Z',
      p_to: '2026-12-15T00:00:00Z',
    });
    expect(points).toEqual([
      {
        id: 3,
        lat: 48.85,
        lng: 2.35,
        accuracyM: 12,
        arrivedAt: '2026-12-14T08:00:00Z',
        leftAt: '2026-12-14T09:00:00Z',
      },
    ]);
  });
});
