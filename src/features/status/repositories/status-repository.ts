import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import type { MyStatus, SetStatusInput, UserStatus } from '../types';

export interface StatusRepository {
  /** Son propre statut (y compris expiré pas encore purgé). */
  getMine(userId: string): Promise<MyStatus | null>;
  /** Statuts en cours de ses relations. */
  list(): Promise<UserStatus[]>;
  /** Publie son statut ; renvoie le nombre d'amis prévenus. */
  set(input: SetStatusInput): Promise<number>;
  clear(): Promise<void>;
}

export function createStatusRepository(getClient: () => AppSupabaseClient): StatusRepository {
  return {
    async getMine(userId) {
      const row = await unwrap(() =>
        getClient()
          .from('user_statuses')
          .select('emoji, text, expires_at')
          .eq('user_id', userId)
          .maybeSingle(),
      );
      return row ? { emoji: row.emoji, text: row.text, expiresAt: row.expires_at } : null;
    },

    async list() {
      const rows = await unwrap(() => getClient().rpc('list_statuses'));
      return (rows ?? []).map((r) => ({
        userId: r.user_id,
        username: r.username,
        displayName: r.display_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
        emoji: r.emoji,
        text: r.text,
        expiresAt: r.expires_at,
        updatedAt: r.updated_at,
      }));
    },

    async set({ emoji, text, expiresAt, notifyFriends }) {
      const notified = await unwrap(() =>
        getClient().rpc('set_my_status', {
          p_emoji: emoji.trim(),
          p_text: text?.trim() ?? '',
          p_expires_at: expiresAt,
          p_notify_friends: notifyFriends,
        }),
      );
      return notified ?? 0;
    },

    async clear() {
      await unwrap(() => getClient().rpc('clear_my_status'));
    },
  };
}

export const statusRepository: StatusRepository = createStatusRepository(getSupabase);
