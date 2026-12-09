import * as Crypto from 'expo-crypto';

import { AppError, toAppError } from '@/errors';
import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import type { Database } from '@/types/database';

import { buildAvatarPath, type PreparedImage } from '../services/avatar';
import type { Profile, ProfileUpdate } from '../types';

type ProfileRow = Pick<
  Database['public']['Tables']['profiles']['Row'],
  | 'id'
  | 'username'
  | 'display_name'
  | 'first_name'
  | 'last_name'
  | 'bio'
  | 'avatar_path'
  | 'profile_visibility'
>;

const AVATAR_BUCKET = 'avatars';
const PROFILE_COLUMNS =
  'id, username, display_name, first_name, last_name, bio, avatar_path, profile_visibility' as const;

export interface ProfileRepository {
  getProfile(userId: string): Promise<Profile>;
  updateProfile(userId: string, update: ProfileUpdate): Promise<Profile>;
  /** Envoie la nouvelle photo, l'associe au profil puis supprime l'ancienne. */
  replaceAvatar(userId: string, image: PreparedImage): Promise<Profile>;
  removeAvatar(userId: string): Promise<Profile>;
}

export function createProfileRepository(getClient: () => AppSupabaseClient): ProfileRepository {
  const avatarUrl = (path: string | null) =>
    path ? getClient().storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl : null;

  const toProfile = (row: ProfileRow): Profile => ({
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    firstName: row.first_name,
    lastName: row.last_name,
    bio: row.bio,
    avatarPath: row.avatar_path,
    avatarUrl: avatarUrl(row.avatar_path),
    visibility: row.profile_visibility,
  });

  async function fetchRow(userId: string): Promise<ProfileRow> {
    const { data, error } = await getClient()
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .single();
    if (error) {
      throw toAppError(error);
    }
    return data;
  }

  async function setAvatarPath(userId: string, path: string | null): Promise<ProfileRow> {
    const { data, error } = await getClient()
      .from('profiles')
      .update({ avatar_path: path })
      .eq('id', userId)
      .select(PROFILE_COLUMNS)
      .single();
    if (error) {
      throw toAppError(error);
    }
    return data;
  }

  async function deleteFile(path: string | null) {
    if (!path) {
      return;
    }
    // Échec non bloquant : le fichier orphelin sera supprimé avec le compte.
    await getClient().storage.from(AVATAR_BUCKET).remove([path]);
  }

  return {
    async getProfile(userId) {
      return toProfile(await fetchRow(userId));
    },

    async updateProfile(userId, update) {
      const { data, error } = await getClient()
        .from('profiles')
        .update({
          username: update.username,
          display_name: update.displayName,
          first_name: update.firstName,
          last_name: update.lastName,
          bio: update.bio,
          profile_visibility: update.visibility,
        })
        .eq('id', userId)
        .select(PROFILE_COLUMNS)
        .single();
      if (error) {
        throw toAppError(error);
      }
      return toProfile(data);
    },

    async replaceAvatar(userId, image) {
      const previous = await fetchRow(userId);
      const path = buildAvatarPath(userId, Crypto.randomUUID());
      const upload = await getClient()
        .storage.from(AVATAR_BUCKET)
        .upload(path, image.bytes, { contentType: image.contentType, upsert: false });
      if (upload.error) {
        throw toAppError(upload.error);
      }
      try {
        const row = await setAvatarPath(userId, path);
        await deleteFile(previous.avatar_path);
        return toProfile(row);
      } catch (error) {
        await deleteFile(path);
        throw toAppError(error);
      }
    },

    async removeAvatar(userId) {
      const previous = await fetchRow(userId);
      if (!previous.avatar_path) {
        throw new AppError('not_found', { userMessage: 'Aucune photo à supprimer.' });
      }
      const row = await setAvatarPath(userId, null);
      await deleteFile(previous.avatar_path);
      return toProfile(row);
    },
  };
}

export const profileRepository: ProfileRepository = createProfileRepository(getSupabase);
