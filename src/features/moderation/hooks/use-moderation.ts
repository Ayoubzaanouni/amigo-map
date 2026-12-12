import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { moderationRepository } from '../repositories/moderation-repository';
import type { ReportReason } from '../types';

export const moderationKeys = { blocked: ['moderation', 'blocked'] as const };

export function useBlockedUsers() {
  return useQuery({
    queryKey: moderationKeys.blocked,
    queryFn: () => moderationRepository.listBlocked(),
  });
}

/** Bloquer / débloquer change ce que l'on voit partout : tout le cache est rafraîchi. */
export function useBlockUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => moderationRepository.block(userId),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useUnblockUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => moderationRepository.unblock(userId),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useReportUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      userId: string;
      reason: ReportReason;
      details?: string;
      messageId?: string;
    }) => moderationRepository.report(input),
    // Un message signalé plusieurs fois peut être masqué : on rafraîchit le chat.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['chat'] }),
  });
}
