import { AppError } from '@/errors';
import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import { buildInviteUrl } from '../services/invite-url';
import type {
  InviteAcceptResult,
  InviteKind,
  InviteLink,
  InvitePreview,
  InviteStatus,
} from '../types';

export interface InvitesRepository {
  createLink(kind: InviteKind, targetId?: string): Promise<InviteLink>;
  revokeLink(token: string): Promise<void>;
  getPreview(token: string): Promise<InvitePreview | null>;
  accept(token: string): Promise<InviteAcceptResult>;
}

export function createInvitesRepository(getClient: () => AppSupabaseClient): InvitesRepository {
  return {
    async createLink(kind, targetId) {
      const rows = await unwrap(() =>
        getClient().rpc('create_invite_link', { p_kind: kind, p_target_id: targetId }),
      );
      const row = rows?.[0];
      if (!row) throw new AppError('unknown');
      return { token: row.token, url: buildInviteUrl(row.token), expiresAt: row.expires_at };
    },

    async revokeLink(token) {
      await unwrap(() => getClient().rpc('revoke_invite_link', { p_token: token }));
    },

    async getPreview(token) {
      const rows = await unwrap(() => getClient().rpc('get_invite', { p_token: token }));
      const r = rows?.[0];
      if (!r) return null;
      return {
        kind: r.kind,
        status: r.status as InviteStatus,
        inviterName: r.inviter_name,
        inviterAvatarUrl: publicStorageUrl('avatars', r.inviter_avatar_path),
        group: r.group_id
          ? {
              id: r.group_id,
              name: r.group_name,
              color: r.group_color,
              avatarUrl: publicStorageUrl('group-images', r.group_avatar_path),
              memberCount: r.group_member_count,
            }
          : null,
        event: r.event_id
          ? {
              id: r.event_id,
              title: r.event_title,
              startsAt: r.event_starts_at,
              place: r.event_place,
            }
          : null,
      };
    },

    async accept(token) {
      const data = (await unwrap(() =>
        getClient().rpc('accept_invite', { p_token: token }),
      )) as Record<string, string | null> | null;
      if (!data?.kind) throw new AppError('unknown');
      return {
        kind: data.kind as InviteKind,
        userId: data.userId ?? null,
        groupId: data.groupId ?? null,
        eventId: data.eventId ?? null,
      };
    },
  };
}

export const invitesRepository: InvitesRepository = createInvitesRepository(getSupabase);
