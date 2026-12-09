import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { friendsRepository } from '../repositories/friends-repository';

export const friendKeys = {
  all: ['friends'] as const,
  search: (username: string) => ['friends', 'search', username] as const,
};

export function useFriendships() {
  return useQuery({ queryKey: friendKeys.all, queryFn: () => friendsRepository.listFriendships() });
}

/** Recherche par pseudo exact ; inactive tant que la saisie fait moins de 3 caractères. */
export function useFindPerson(username: string) {
  const trimmed = username.trim();
  return useQuery({
    queryKey: friendKeys.search(trimmed.toLowerCase()),
    queryFn: () => friendsRepository.findByUsername(trimmed),
    enabled: trimmed.length >= 3,
    staleTime: 60_000,
  });
}

function useInvalidateFriends() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: friendKeys.all });
}

export function useSendFriendRequest() {
  const invalidate = useInvalidateFriends();
  return useMutation({
    mutationFn: (userId: string) => friendsRepository.sendRequest(userId),
    onSuccess: invalidate,
  });
}

export function useRespondFriendRequest() {
  const invalidate = useInvalidateFriends();
  return useMutation({
    mutationFn: ({ userId, accept }: { userId: string; accept: boolean }) =>
      friendsRepository.respond(userId, accept),
    onSuccess: invalidate,
  });
}

export function useRemoveFriendship() {
  const invalidate = useInvalidateFriends();
  return useMutation({
    mutationFn: (userId: string) => friendsRepository.remove(userId),
    onSuccess: invalidate,
  });
}
