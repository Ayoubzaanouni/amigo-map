import * as Crypto from 'expo-crypto';

import { AppError } from '@/errors';
import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';
import { buildImagePath, type PreparedImage } from '@/services/images';

import type {
  Group,
  GroupInput,
  GroupMember,
  GroupRole,
  PendingGroupInvitation,
  ReceivedGroupInvitation,
} from '../types';

const BUCKET = 'group-images';

export interface GroupsRepository {
  listMyGroups(): Promise<Group[]>;
  listMembers(groupId: string): Promise<GroupMember[]>;
  listReceivedInvitations(): Promise<ReceivedGroupInvitation[]>;
  listPendingInvitations(groupId: string): Promise<PendingGroupInvitation[]>;
  createGroup(input: GroupInput): Promise<string>;
  updateGroup(groupId: string, input: GroupInput): Promise<void>;
  deleteGroup(groupId: string): Promise<void>;
  setGroupImage(groupId: string, image: PreparedImage, previousPath: string | null): Promise<void>;
  invite(groupId: string, userId: string): Promise<void>;
  respondToInvitation(invitationId: string, accept: boolean): Promise<void>;
  cancelInvitation(invitationId: string): Promise<void>;
  leave(groupId: string): Promise<void>;
  removeMember(groupId: string, userId: string): Promise<void>;
  setRole(groupId: string, userId: string, role: Exclude<GroupRole, 'owner'>): Promise<void>;
  transferOwnership(groupId: string, userId: string): Promise<void>;
}

export function createGroupsRepository(getClient: () => AppSupabaseClient): GroupsRepository {
  const rpc = getClient;

  async function removeGroupFiles(groupId: string) {
    const storage = getClient().storage.from(BUCKET);
    const { data } = await storage.list(groupId);
    if (data && data.length > 0) {
      await storage.remove(data.map((f) => `${groupId}/${f.name}`));
    }
  }

  return {
    async listMyGroups() {
      const rows = await unwrap(() => rpc().rpc('list_my_groups'));
      return (rows ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        color: r.color,
        avatarPath: r.avatar_path,
        avatarUrl: publicStorageUrl(BUCKET, r.avatar_path),
        myRole: r.my_role,
        memberCount: r.member_count,
      }));
    },

    async listMembers(groupId) {
      const rows = await unwrap(() => rpc().rpc('list_group_members', { p_group_id: groupId }));
      return (rows ?? []).map((r) => ({
        userId: r.user_id,
        username: r.username,
        displayName: r.display_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
        role: r.role,
      }));
    },

    async listReceivedInvitations() {
      const rows = await unwrap(() => rpc().rpc('list_my_group_invitations'));
      return (rows ?? []).map((r) => ({
        id: r.id,
        groupId: r.group_id,
        groupName: r.group_name,
        groupColor: r.group_color,
        groupAvatarUrl: publicStorageUrl(BUCKET, r.group_avatar_path),
        inviterName: r.inviter_display_name,
        memberCount: r.member_count,
      }));
    },

    async listPendingInvitations(groupId) {
      const rows = await unwrap(() =>
        rpc().rpc('list_group_pending_invitations', { p_group_id: groupId }),
      );
      return (rows ?? []).map((r) => ({
        id: r.id,
        inviteeId: r.invitee_id,
        username: r.username,
        displayName: r.display_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
      }));
    },

    async createGroup({ name, description, color }) {
      const id = await unwrap(() =>
        rpc().rpc('create_group', {
          p_name: name,
          p_description: description ?? undefined,
          p_color: color,
        }),
      );
      if (typeof id !== 'string') {
        throw new AppError('unknown');
      }
      return id;
    },

    async updateGroup(groupId, { name, description, color }) {
      const rows = await unwrap(() =>
        getClient()
          .from('groups')
          .update({ name, description, color })
          .eq('id', groupId)
          .select('id'),
      );
      if (!rows || rows.length === 0) {
        throw new AppError('permission_denied');
      }
    },

    async deleteGroup(groupId) {
      // Les fichiers doivent être supprimés via l'API Storage, avant le groupe
      // (après, la RLS ne permettrait plus d'y accéder).
      await removeGroupFiles(groupId);
      await unwrap(() => rpc().rpc('delete_group', { p_group_id: groupId }));
    },

    async setGroupImage(groupId, image, previousPath) {
      const path = buildImagePath(groupId, Crypto.randomUUID());
      await unwrap(() =>
        getClient()
          .storage.from(BUCKET)
          .upload(path, image.bytes, { contentType: image.contentType, upsert: false }),
      );
      try {
        await unwrap(() =>
          getClient().from('groups').update({ avatar_path: path }).eq('id', groupId).select('id'),
        );
      } catch (error) {
        await getClient().storage.from(BUCKET).remove([path]);
        throw error;
      }
      if (previousPath) {
        await getClient().storage.from(BUCKET).remove([previousPath]);
      }
    },

    async invite(groupId, userId) {
      await unwrap(() => rpc().rpc('invite_to_group', { p_group_id: groupId, p_invitee: userId }));
    },

    async respondToInvitation(invitationId, accept) {
      await unwrap(() =>
        rpc().rpc('respond_to_group_invitation', {
          p_invitation_id: invitationId,
          p_accept: accept,
        }),
      );
    },

    async cancelInvitation(invitationId) {
      await unwrap(() => rpc().rpc('cancel_group_invitation', { p_invitation_id: invitationId }));
    },

    async leave(groupId) {
      await unwrap(() => rpc().rpc('leave_group', { p_group_id: groupId }));
    },

    async removeMember(groupId, userId) {
      await unwrap(() =>
        rpc().rpc('remove_group_member', { p_group_id: groupId, p_user_id: userId }),
      );
    },

    async setRole(groupId, userId, role) {
      await unwrap(() =>
        rpc().rpc('set_group_member_role', {
          p_group_id: groupId,
          p_user_id: userId,
          p_role: role,
        }),
      );
    },

    async transferOwnership(groupId, userId) {
      await unwrap(() =>
        rpc().rpc('transfer_group_ownership', { p_group_id: groupId, p_new_owner: userId }),
      );
    },
  };
}

export const groupsRepository: GroupsRepository = createGroupsRepository(getSupabase);
