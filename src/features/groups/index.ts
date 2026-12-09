// API publique de la feature « groups ».
export { ColorPicker } from './components/color-picker';
export { GroupAvatar } from './components/group-avatar';
export { GroupForm } from './components/group-form';
export { GROUP_COLORS, ROLE_LABELS } from './constants';
export {
  groupKeys,
  useCancelGroupInvitation,
  useChangeGroupImage,
  useCreateGroup,
  useDeleteGroup,
  useGroupMembers,
  useGroupPendingInvitations,
  useInviteToGroup,
  useLeaveGroup,
  useMyGroup,
  useMyGroups,
  useReceivedGroupInvitations,
  useRemoveGroupMember,
  useRespondToGroupInvitation,
  useSetGroupMemberRole,
  useTransferGroupOwnership,
  useUpdateGroup,
} from './hooks/use-groups';
export * from './services/group-permissions';
export type {
  Group,
  GroupInput,
  GroupMember,
  GroupRole,
  PendingGroupInvitation,
  ReceivedGroupInvitation,
} from './types';
