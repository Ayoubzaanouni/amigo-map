import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import type { PlaceAlertForMe, PlaceEvent, SavedPlace, SavePlaceInput } from '../types';

export interface SavedPlacesRepository {
  listMine(): Promise<SavedPlace[]>;
  save(input: SavePlaceInput): Promise<string>;
  remove(placeId: string): Promise<void>;
  listAlertsForMe(): Promise<PlaceAlertForMe[]>;
  mute(placeId: string): Promise<void>;
  reportEvent(placeId: string, event: PlaceEvent): Promise<number>;
}

export function createSavedPlacesRepository(
  getClient: () => AppSupabaseClient,
): SavedPlacesRepository {
  return {
    async listMine() {
      const rows = await unwrap(() => getClient().rpc('list_my_places'));
      return (rows ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        emoji: r.emoji,
        lat: r.lat,
        lng: r.lng,
        radiusM: r.radius_m,
        recipientIds: r.recipient_ids ?? [],
        recipientNames: r.recipient_names ?? [],
      }));
    },
    async save(input) {
      const id = await unwrap(() =>
        getClient().rpc('save_place', {
          p_name: input.name,
          p_lat: input.lat,
          p_lng: input.lng,
          p_radius_m: input.radiusM,
          p_emoji: input.emoji,
          p_recipient_ids: input.recipientIds,
          p_place_id: input.id ?? undefined,
        }),
      );
      return id as string;
    },
    async remove(placeId) {
      await unwrap(() => getClient().rpc('delete_place', { p_place_id: placeId }));
    },
    async listAlertsForMe() {
      const rows = await unwrap(() => getClient().rpc('list_place_alerts_for_me'));
      return (rows ?? []).map((r) => ({
        ownerId: r.owner_id,
        ownerName: r.owner_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
        placeId: r.place_id,
        placeName: r.place_name,
        emoji: r.emoji,
      }));
    },
    async mute(placeId) {
      await unwrap(() => getClient().rpc('mute_place_alert', { p_place_id: placeId }));
    },
    async reportEvent(placeId, event) {
      const n = await unwrap(() =>
        getClient().rpc('report_place_event', { p_place_id: placeId, p_event: event }),
      );
      return Number(n ?? 0);
    },
  };
}

export const savedPlacesRepository: SavedPlacesRepository =
  createSavedPlacesRepository(getSupabase);
