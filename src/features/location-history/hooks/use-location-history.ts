import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCurrentUserId } from '@/features/auth';

import { locationHistoryRepository } from '../repositories/location-history-repository';
import type { HistorySettings } from '../types';

export const historyKeys = {
  all: ['history'] as const,
  settings: (userId: string) => ['history', 'settings', userId] as const,
  points: (userId: string, from: string, to: string) =>
    ['history', 'points', userId, from, to] as const,
};

/** Ses réglages d'historique (null = désactivé). */
export function useHistorySettings() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: historyKeys.settings(userId),
    queryFn: () => locationHistoryRepository.getSettings(userId),
    staleTime: 5 * 60_000,
  });
}

export function useSaveHistorySettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: HistorySettings | null) =>
      locationHistoryRepository.saveSettings(settings),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: historyKeys.all }),
  });
}

export function useClearHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => locationHistoryRepository.clear(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: historyKeys.all }),
  });
}

/** Points d'une personne sur une période ; rafraîchis tant que la période est en cours. */
export function useLocationHistory(userId: string, from: string, to: string, enabled = true) {
  const ongoing = () => Date.parse(to) > Date.now();
  return useQuery({
    queryKey: historyKeys.points(userId, from, to),
    queryFn: () => locationHistoryRepository.list(userId, from, to),
    enabled,
    staleTime: () => (ongoing() ? 60_000 : Infinity),
    refetchInterval: () => (ongoing() ? 2 * 60_000 : false),
  });
}
