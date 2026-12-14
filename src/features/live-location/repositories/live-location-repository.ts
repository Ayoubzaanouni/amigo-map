import { AppError } from '@/errors';
import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import type {
  ActiveShare,
  BubbleHours,
  BubbleRadius,
  LivePosition,
  MyBubble,
  PositionSample,
  StartShareInput,
} from '../types';

export interface LiveLocationRepository {
  startShare(input: StartShareInput): Promise<string>;
  stopShare(shareId: string): Promise<void>;
  listActiveShares(): Promise<ActiveShare[]>;
  listLivePositions(): Promise<LivePosition[]>;
  /** Envoie une position ; false = plus aucun partage actif (arrêter le suivi). */
  pushPosition(sample: PositionSample): Promise<boolean>;
  /** Hors partage : alimente l'historique ; false = historique désactivé. */
  recordHistory(sample: PositionSample): Promise<boolean>;
  /** Sa bulle en cours (null sans bulle ; peut être expirée mais pas encore purgée). */
  getMyBubble(userId: string): Promise<MyBubble | null>;
  /** Crée ou remplace sa bulle autour de sa position ; renvoie sa date de fin. */
  startBubble(
    position: { lat: number; lng: number },
    radiusM: BubbleRadius,
    hours: BubbleHours,
  ): Promise<string>;
  stopBubble(): Promise<void>;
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
        bubbleRadiusM: r.bubble_radius_m,
        bubbleExpiresAt: r.bubble_expires_at,
        trailVisible: r.trail_visible === true,
      }));
    },

    async getMyBubble(userId) {
      const row = await unwrap(() =>
        getClient()
          .from('location_bubbles')
          .select('radius_m, expires_at')
          .eq('user_id', userId)
          .maybeSingle(),
      );
      return row ? { radiusM: row.radius_m, expiresAt: row.expires_at } : null;
    },

    async startBubble(position, radiusM, hours) {
      const expiresAt = await unwrap(() =>
        getClient().rpc('start_bubble', {
          p_lat: position.lat,
          p_lng: position.lng,
          p_radius_m: radiusM,
          p_hours: hours,
        }),
      );
      return expiresAt as string;
    },

    async stopBubble() {
      await unwrap(() => getClient().rpc('stop_bubble'));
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

    async recordHistory(sample) {
      const recording = await unwrap(() =>
        getClient().rpc('record_location_history', {
          p_lat: sample.lat,
          p_lng: sample.lng,
          p_accuracy_m: sample.accuracyM ?? undefined,
          p_recorded_at: sample.recordedAt,
        }),
      );
      return recording === true;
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
