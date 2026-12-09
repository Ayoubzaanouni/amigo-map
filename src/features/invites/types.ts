export type InviteKind = 'friend' | 'group' | 'event';
export type InviteStatus = 'valid' | 'expired' | 'revoked' | 'own' | 'already';

export interface InviteLink {
  token: string;
  url: string;
  expiresAt: string;
}

export interface InvitePreview {
  kind: InviteKind;
  status: InviteStatus;
  inviterName: string;
  inviterAvatarUrl: string | null;
  group: {
    id: string;
    name: string;
    color: string;
    avatarUrl: string | null;
    memberCount: number;
  } | null;
  event: { id: string; title: string; startsAt: string; place: string | null } | null;
}

export interface InviteAcceptResult {
  kind: InviteKind;
  userId: string | null;
  groupId: string | null;
  eventId: string | null;
}
