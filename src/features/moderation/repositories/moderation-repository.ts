import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import type { BlockedUser, ReportReason } from '../types';

export interface ModerationRepository {
  block(userId: string): Promise<void>;
  unblock(userId: string): Promise<void>;
  listBlocked(): Promise<BlockedUser[]>;
  report(input: {
    userId: string;
    reason: ReportReason;
    details?: string;
    messageId?: string;
  }): Promise<void>;
}

export function createModerationRepository(
  getClient: () => AppSupabaseClient,
): ModerationRepository {
  return {
    async block(userId) {
      await unwrap(() => getClient().rpc('block_user', { p_user_id: userId }));
    },
    async unblock(userId) {
      await unwrap(() => getClient().rpc('unblock_user', { p_user_id: userId }));
    },
    async listBlocked() {
      const rows = await unwrap(() => getClient().rpc('list_blocked_users'));
      return (rows ?? []).map((r) => ({
        userId: r.user_id,
        username: r.username,
        displayName: r.display_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
      }));
    },
    async report({ userId, reason, details, messageId }) {
      await unwrap(() =>
        getClient().rpc('report_user', {
          p_user_id: userId,
          p_reason: reason,
          p_details: details?.trim() || undefined,
          p_message_id: messageId,
        }),
      );
    },
  };
}

export const moderationRepository: ModerationRepository = createModerationRepository(getSupabase);
