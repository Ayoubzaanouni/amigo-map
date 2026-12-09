import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { pickSquareImage, prepareSquareImage } from '@/services/images';

import { groupsRepository } from '../repositories/groups-repository';
import type { GroupInput, GroupRole } from '../types';

export const groupKeys = {
  all: ['groups'] as const,
  mine: () => ['groups', 'mine'] as const,
  members: (groupId: string) => ['groups', groupId, 'members'] as const,
  pending: (groupId: string) => ['groups', groupId, 'pending-invitations'] as const,
  receivedInvitations: () => ['groups', 'received-invitations'] as const,
};

export function useMyGroups() {
  return useQuery({ queryKey: groupKeys.mine(), queryFn: () => groupsRepository.listMyGroups() });
}

/** Un de mes groupes (dérivé de la liste : une seule requête, cache partagé). */
export function useMyGroup(groupId: string) {
  return useQuery({
    queryKey: groupKeys.mine(),
    queryFn: () => groupsRepository.listMyGroups(),
    select: (groups) => groups.find((g) => g.id === groupId) ?? null,
  });
}

export function useGroupMembers(groupId: string) {
  return useQuery({
    queryKey: groupKeys.members(groupId),
    queryFn: () => groupsRepository.listMembers(groupId),
  });
}

export function useGroupPendingInvitations(groupId: string, enabled: boolean) {
  return useQuery({
    queryKey: groupKeys.pending(groupId),
    queryFn: () => groupsRepository.listPendingInvitations(groupId),
    enabled,
  });
}

export function useReceivedGroupInvitations() {
  return useQuery({
    queryKey: groupKeys.receivedInvitations(),
    queryFn: () => groupsRepository.listReceivedInvitations(),
  });
}

/** Toute modification d'un groupe rafraîchit l'ensemble des données de groupes. */
function useGroupsMutation<TVariables, TResult>(fn: (v: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: groupKeys.all }),
  });
}

export const useCreateGroup = () =>
  useGroupsMutation((input: GroupInput) => groupsRepository.createGroup(input));

export const useUpdateGroup = (groupId: string) =>
  useGroupsMutation((input: GroupInput) => groupsRepository.updateGroup(groupId, input));

export const useDeleteGroup = () =>
  useGroupsMutation((groupId: string) => groupsRepository.deleteGroup(groupId));

export const useChangeGroupImage = (groupId: string) =>
  useGroupsMutation(async (previousPath: string | null) => {
    const uri = await pickSquareImage();
    if (!uri) {
      return false;
    }
    await groupsRepository.setGroupImage(groupId, await prepareSquareImage(uri), previousPath);
    return true;
  });

export const useInviteToGroup = (groupId: string) =>
  useGroupsMutation((userId: string) => groupsRepository.invite(groupId, userId));

export const useRespondToGroupInvitation = () =>
  useGroupsMutation(({ invitationId, accept }: { invitationId: string; accept: boolean }) =>
    groupsRepository.respondToInvitation(invitationId, accept),
  );

export const useCancelGroupInvitation = () =>
  useGroupsMutation((invitationId: string) => groupsRepository.cancelInvitation(invitationId));

export const useLeaveGroup = () =>
  useGroupsMutation((groupId: string) => groupsRepository.leave(groupId));

export const useRemoveGroupMember = (groupId: string) =>
  useGroupsMutation((userId: string) => groupsRepository.removeMember(groupId, userId));

export const useSetGroupMemberRole = (groupId: string) =>
  useGroupsMutation(({ userId, role }: { userId: string; role: Exclude<GroupRole, 'owner'> }) =>
    groupsRepository.setRole(groupId, userId, role),
  );

export const useTransferGroupOwnership = (groupId: string) =>
  useGroupsMutation((userId: string) => groupsRepository.transferOwnership(groupId, userId));
