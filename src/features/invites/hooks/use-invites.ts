import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invitesRepository } from '../repositories/invites-repository';
import type { InviteKind } from '../types';

export const inviteKeys = {
  link: (kind: InviteKind, targetId?: string) =>
    ['invites', 'link', kind, targetId ?? 'me'] as const,
  preview: (token: string) => ['invites', 'preview', token] as const,
};

/** Lien d'invitation actif (créé à la demande, réutilisé s'il existe). */
export function useInviteLink(kind: InviteKind, targetId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: inviteKeys.link(kind, targetId),
    queryFn: () => invitesRepository.createLink(kind, targetId),
    enabled,
    staleTime: 60 * 60_000,
  });
}

export function useRegenerateInviteLink(kind: InviteKind, targetId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (token: string) => {
      await invitesRepository.revokeLink(token);
      return invitesRepository.createLink(kind, targetId);
    },
    onSuccess: (link) => queryClient.setQueryData(inviteKeys.link(kind, targetId), link),
  });
}

export function useInvitePreview(token: string, enabled: boolean) {
  return useQuery({
    queryKey: inviteKeys.preview(token),
    queryFn: () => invitesRepository.getPreview(token),
    enabled,
  });
}

/** Accepte l'invitation puis rafraîchit toutes les données concernées. */
export function useAcceptInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => invitesRepository.accept(token),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
