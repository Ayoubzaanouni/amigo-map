import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import type { StartTripInput, Trip } from '../types';

export interface TripsRepository {
  /** Trajets en cours : le sien et ceux qu'on suit. */
  list(): Promise<Trip[]>;
  start(input: StartTripInput): Promise<string>;
  extend(tripId: string, minutes: number): Promise<void>;
  /** Arrivée déclarée (true) ou annulation (false). */
  finish(tripId: string, arrived: boolean): Promise<void>;
}

export function createTripsRepository(getClient: () => AppSupabaseClient): TripsRepository {
  return {
    async list() {
      const rows = await unwrap(() => getClient().rpc('list_trips'));
      return (rows ?? []).map((r) => ({
        id: r.id,
        ownerId: r.owner_id,
        displayName: r.display_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
        isMine: r.is_mine,
        destinationLabel: r.destination_label,
        destLat: r.dest_lat,
        destLng: r.dest_lng,
        startedAt: r.started_at,
        expectedArrivalAt: r.expected_arrival_at,
        remainingM: r.remaining_m,
        positionAt: r.position_at,
      }));
    },

    async start(input) {
      const id = await unwrap(() =>
        getClient().rpc('start_trip', {
          p_recipient_ids: input.recipientIds,
          p_group_id: input.groupId ?? undefined,
          p_destination_label: input.destinationLabel.trim(),
          p_dest_lat: input.destLat,
          p_dest_lng: input.destLng,
          p_expected_minutes: input.expectedMinutes,
        }),
      );
      return id as string;
    },

    async extend(tripId, minutes) {
      await unwrap(() => getClient().rpc('extend_trip', { p_trip_id: tripId, p_minutes: minutes }));
    },

    async finish(tripId, arrived) {
      await unwrap(() => getClient().rpc('finish_trip', { p_trip_id: tripId, p_arrived: arrived }));
    },
  };
}

export const tripsRepository: TripsRepository = createTripsRepository(getSupabase);
