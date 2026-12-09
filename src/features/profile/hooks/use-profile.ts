import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCurrentUserId } from '@/features/auth';

import { profileRepository } from '../repositories/profile-repository';
import { pickAvatarImage, prepareAvatarImage } from '../services/avatar';
import type { Profile, ProfileUpdate } from '../types';

export const profileKeys = {
  all: ['profiles'] as const,
  detail: (userId: string) => ['profiles', userId] as const,
};

/** Profil de l'utilisateur connecté. */
export function useMyProfile() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: profileKeys.detail(userId),
    queryFn: () => profileRepository.getProfile(userId),
  });
}

function useProfileCacheUpdater() {
  const queryClient = useQueryClient();
  return (profile: Profile) => queryClient.setQueryData(profileKeys.detail(profile.id), profile);
}

export function useUpdateProfile() {
  const userId = useCurrentUserId();
  const updateCache = useProfileCacheUpdater();
  return useMutation({
    mutationFn: (update: ProfileUpdate) => profileRepository.updateProfile(userId, update),
    onSuccess: updateCache,
  });
}

/**
 * Choisit une photo dans la galerie, la prépare et la publie.
 * Renvoie null si l'utilisateur a annulé la sélection.
 */
export function useChangeAvatar() {
  const userId = useCurrentUserId();
  const updateCache = useProfileCacheUpdater();
  return useMutation({
    mutationFn: async (): Promise<Profile | null> => {
      const uri = await pickAvatarImage();
      if (!uri) {
        return null;
      }
      const image = await prepareAvatarImage(uri);
      return profileRepository.replaceAvatar(userId, image);
    },
    onSuccess: (profile) => profile && updateCache(profile),
  });
}

export function useRemoveAvatar() {
  const userId = useCurrentUserId();
  const updateCache = useProfileCacheUpdater();
  return useMutation({
    mutationFn: () => profileRepository.removeAvatar(userId),
    onSuccess: updateCache,
  });
}
