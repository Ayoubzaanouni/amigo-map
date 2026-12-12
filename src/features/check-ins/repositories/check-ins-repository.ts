import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import type { CheckIn, CheckInKind, SendCheckInInput } from '../types';

export interface CheckInsRepository {
  list(): Promise<CheckIn[]>;
  send(input: SendCheckInInput): Promise<string>;
  requestCheckIn(userId: string): Promise<void>;
}

export function createCheckInsRepository(getClient: () => AppSupabaseClient): CheckInsRepository {
  return {
    async list() {
      const rows = await unwrap(() => getClient().rpc('list_check_ins'));
      return (rows ?? []).map((r) => ({
        id: r.id,
        userId: r.user_id,
        displayName: r.display_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
        kind: r.kind as CheckInKind,
        message: r.message,
        placeLabel: r.place_label,
        lat: r.lat,
        lng: r.lng,
        createdAt: r.created_at,
        isMine: r.is_mine,
        recipientNames: r.recipient_names,
      }));
    },

    async send(input) {
      const id = await unwrap(() =>
        getClient().rpc('send_check_in', {
          p_kind: input.kind,
          p_recipient_ids: input.recipientIds,
          p_group_id: input.groupId ?? undefined,
          p_message: input.message ?? undefined,
          p_place_label: input.placeLabel ?? undefined,
          p_lat: input.position?.lat,
          p_lng: input.position?.lng,
          p_accuracy_m: input.position?.accuracyM ?? undefined,
        }),
      );
      return id as string;
    },

    async requestCheckIn(userId) {
      await unwrap(() => getClient().rpc('request_check_in', { p_user_id: userId }));
    },
  };
}

export const checkInsRepository: CheckInsRepository = createCheckInsRepository(getSupabase);
