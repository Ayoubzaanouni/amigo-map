import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { unwrap } from '@/lib/supabase/unwrap';

import type { HistoryPoint, HistorySettings, RetentionDays } from '../types';

export interface LocationHistoryRepository {
  /** Ses réglages ; null = historique désactivé. */
  getSettings(userId: string): Promise<HistorySettings | null>;
  /** Active ou met à jour l'historique ; null le désactive et l'efface. */
  saveSettings(settings: HistorySettings | null): Promise<void>;
  clear(): Promise<void>;
  /** Points d'une personne sur une période (soi-même, ou parcours partagé). */
  list(userId: string, from: string, to: string): Promise<HistoryPoint[]>;
}

export function createLocationHistoryRepository(
  getClient: () => AppSupabaseClient,
): LocationHistoryRepository {
  return {
    async getSettings(userId) {
      const row = await unwrap(() =>
        getClient()
          .from('location_history_settings')
          .select('retention_days, share_trail')
          .eq('user_id', userId)
          .maybeSingle(),
      );
      return row
        ? { retentionDays: row.retention_days as RetentionDays, shareTrail: row.share_trail }
        : null;
    },

    async saveSettings(settings) {
      await unwrap(() =>
        getClient().rpc(
          'set_location_history',
          settings
            ? {
                p_enabled: true,
                p_retention_days: settings.retentionDays,
                p_share_trail: settings.shareTrail,
              }
            : { p_enabled: false },
        ),
      );
    },

    async clear() {
      await unwrap(() => getClient().rpc('clear_location_history'));
    },

    async list(userId, from, to) {
      const rows = await unwrap(() =>
        getClient().rpc('list_location_history', { p_user_id: userId, p_from: from, p_to: to }),
      );
      return (rows ?? []).map((r) => ({
        id: r.id,
        lat: r.lat,
        lng: r.lng,
        accuracyM: r.accuracy_m,
        arrivedAt: r.arrived_at,
        leftAt: r.left_at,
      }));
    },
  };
}

export const locationHistoryRepository: LocationHistoryRepository =
  createLocationHistoryRepository(getSupabase);
