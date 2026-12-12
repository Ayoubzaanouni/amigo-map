import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import type { EventItem } from '../types';

export interface EventItemsRepository {
  list(eventId: string): Promise<EventItem[]>;
  add(eventId: string, label: string, assignToMe: boolean): Promise<string>;
  /** Se charger d'un élément (true) ou se désister (false). */
  claim(itemId: string, claim: boolean): Promise<void>;
  setDone(itemId: string, done: boolean): Promise<void>;
  remove(itemId: string): Promise<void>;
}

export function createEventItemsRepository(
  getClient: () => AppSupabaseClient,
): EventItemsRepository {
  return {
    async list(eventId) {
      const rows = await unwrap(() => getClient().rpc('list_event_items', { p_event_id: eventId }));
      return (rows ?? []).map((r) => ({
        id: r.id,
        label: r.label,
        createdBy: r.created_by,
        assignedTo: r.assigned_to,
        assignedName: r.assigned_name,
        assignedAvatarUrl: publicStorageUrl('avatars', r.assigned_avatar_path),
        done: r.done,
        createdAt: r.created_at,
      }));
    },

    async add(eventId, label, assignToMe) {
      const id = await unwrap(() =>
        getClient().rpc('add_event_item', {
          p_event_id: eventId,
          p_label: label.trim(),
          p_assign_to_me: assignToMe,
        }),
      );
      return id as string;
    },

    async claim(itemId, claim) {
      await unwrap(() =>
        getClient().rpc('claim_event_item', { p_item_id: itemId, p_claim: claim }),
      );
    },

    async setDone(itemId, done) {
      await unwrap(() =>
        getClient().rpc('set_event_item_done', { p_item_id: itemId, p_done: done }),
      );
    },

    async remove(itemId) {
      await unwrap(() => getClient().rpc('delete_event_item', { p_item_id: itemId }));
    },
  };
}

export const eventItemsRepository: EventItemsRepository = createEventItemsRepository(getSupabase);
