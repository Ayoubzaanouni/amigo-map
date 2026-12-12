import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCurrentUserId } from '@/features/auth';

import { statusRepository } from '../repositories/status-repository';
import { isStatusActive } from '../services/status-logic';
import type { SetStatusInput } from '../types';

export const statusKeys = {
  all: ['status'] as const,
  mine: (userId: string) => ['status', 'mine', userId] as const,
  list: () => ['status', 'list'] as const,
};

/** Son statut en cours (null s'il n'y en a pas ou s'il a expiré). */
export function useMyStatus() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: statusKeys.mine(userId),
    queryFn: () => statusRepository.getMine(userId),
    select: (status) => (status && isStatusActive(status.expiresAt) ? status : null),
  });
}

/** Statuts de ses relations, rafraîchis régulièrement. */
export function useStatuses() {
  return useQuery({
    queryKey: statusKeys.list(),
    queryFn: () => statusRepository.list(),
    staleTime: 60_000,
    refetchInterval: 2 * 60_000,
    select: (list) => list.filter((s) => isStatusActive(s.expiresAt)),
  });
}

export function useSetStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SetStatusInput) => statusRepository.set(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: statusKeys.all }),
  });
}

export function useClearStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => statusRepository.clear(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: statusKeys.all }),
  });
}
