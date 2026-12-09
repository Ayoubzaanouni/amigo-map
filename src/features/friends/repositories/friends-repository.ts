import { AppError } from '@/errors';
import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import type { Friendship, FriendshipDirection, PersonSummary } from '../types';

export interface FriendsRepository {
  listFriendships(): Promise<Friendship[]>;
  /** Recherche par pseudo exact (identité minimale). */
  findByUsername(username: string): Promise<PersonSummary | null>;
  sendRequest(userId: string): Promise<'pending' | 'accepted'>;
  respond(requesterId: string, accept: boolean): Promise<void>;
  remove(userId: string): Promise<void>;
}

export function createFriendsRepository(getClient: () => AppSupabaseClient): FriendsRepository {
  return {
    async listFriendships() {
      const rows = await unwrap(() => getClient().rpc('list_my_friendships'));
      return (rows ?? []).map((r) => ({
        userId: r.user_id,
        username: r.username,
        displayName: r.display_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
        status: r.status,
        direction: r.direction as FriendshipDirection,
      }));
    },

    async findByUsername(username) {
      const rows = await unwrap(() =>
        getClient().rpc('find_profile_by_username', { search_username: username.trim() }),
      );
      const row = rows?.[0];
      return row
        ? {
            userId: row.id,
            username: row.username,
            displayName: row.display_name,
            avatarUrl: publicStorageUrl('avatars', row.avatar_path),
          }
        : null;
    },

    async sendRequest(userId) {
      const status = await unwrap(() =>
        getClient().rpc('send_friend_request', { p_target: userId }),
      );
      if (status !== 'pending' && status !== 'accepted') {
        throw new AppError('unknown');
      }
      return status;
    },

    async respond(requesterId, accept) {
      await unwrap(() =>
        getClient().rpc('respond_friend_request', { p_requester: requesterId, p_accept: accept }),
      );
    },

    async remove(userId) {
      await unwrap(() => getClient().rpc('remove_friendship', { p_other: userId }));
    },
  };
}

export const friendsRepository: FriendsRepository = createFriendsRepository(getSupabase);
