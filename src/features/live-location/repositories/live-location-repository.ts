import { AppError } from '@/errors';
import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import type { ActiveShare, LivePosition, PositionSample, StartShareInput } from '../types';

export interface LiveLocationRepository {
  startShare(input: StartShareInput): Promise<string>;
  stopShare(shareId: string): Promise<void>;
  listActiveShares(): Promise<ActiveShare[]>;
  listLivePositions(): Promise<LivePosition[]>;
  /** Envoie une position ; false = plus aucun partage actif (arrêter le suivi). */
  pushPosition(sample: PositionSample): Promise<boolean>;
  /** Abonnement temps réel (filtré par la RLS) ; renvoie la fonction de désabonnement. */
  subscribe(onChange: () => void): () => void;
}

export function createLiveLocationRepository(
  getClient: () => AppSupabaseClient,
): LiveLocationRepository {
  return {
    async startShare({ recipientIds, groupId, duration }) {
      const id = await unwrap(() =>
        getClient().rpc('start_location_share', {
          p_recipient_ids: recipientIds,
          p_group_id: groupId ?? undefined,
          p_duration_minutes: duration ?? undefined,
        }),
      );
      if (typeof id !== 'string') {
        throw new AppError('unknown');
      }
      return id;
    },

    async stopShare(shareId) {
      await unwrap(() => getClient().rpc('stop_location_share', { p_share_id: shareId }));
    },

    async listActiveShares() {
      const rows = await unwrap(() => getClient().rpc('list_my_active_shares'));
      return (rows ?? []).map((r) => ({
        id: r.id,
        startedAt: r.started_at,
        expiresAt: r.expires_at,
        groupName: r.group_name,
        recipientCount: r.recipient_count,
        recipientNames: r.recipient_names ?? [],
      }));
    },

    async listLivePositions() {
      const rows = await unwrap(() => getClient().rpc('get_visible_live_positions'));
      return (rows ?? []).map((r) => ({
        userId: r.user_id,
        username: r.username,
        displayName: r.display_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
        lat: r.lat,
        lng: r.lng,
        accuracyM: r.accuracy_m,
        recordedAt: r.recorded_at,
        batteryLevel: r.battery_level,
        batteryCharging: r.battery_charging,
        expiresAt: r.expires_at,
      }));
    },

    async pushPosition(sample) {
      const active = await unwrap(() =>
        getClient().rpc('update_live_position', {
          p_lat: sample.lat,
          p_lng: sample.lng,
          p_accuracy_m: sample.accuracyM ?? undefined,
          p_heading: sample.heading ?? undefined,
          p_speed: sample.speed ?? undefined,
          p_recorded_at: sample.recordedAt,
          p_battery_level: sample.batteryLevel ?? undefined,
          p_battery_charging: sample.batteryCharging ?? undefined,
        }),
      );
      return active === true;
    },

    subscribe(onChange) {
      const channel = getClient()
        .channel(`live-positions-${Date.now()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'live_positions' }, onChange)
        .subscribe();
      return () => {
        void getClient().removeChannel(channel);
      };
    },
  };
}

export const liveLocationRepository: LiveLocationRepository =
  createLiveLocationRepository(getSupabase);
