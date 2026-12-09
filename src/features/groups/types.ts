export type GroupRole = 'owner' | 'admin' | 'member';

export interface Group {
  id: string;
  name: string;
  description: string | null;
  color: string;
  avatarPath: string | null;
  avatarUrl: string | null;
  myRole: GroupRole;
  memberCount: number;
}

export interface GroupMember {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: GroupRole;
}

export interface ReceivedGroupInvitation {
  id: string;
  groupId: string;
  groupName: string;
  groupColor: string;
  groupAvatarUrl: string | null;
  inviterName: string | null;
  memberCount: number;
}

export interface PendingGroupInvitation {
  id: string;
  inviteeId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface GroupInput {
  name: string;
  description: string | null;
  color: string;
}
