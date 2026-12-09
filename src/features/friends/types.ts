/** Identité minimale d'une personne (visible même si son profil est privé). */
export interface PersonSummary {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export type FriendshipDirection = 'mutual' | 'outgoing' | 'incoming';

export interface Friendship extends PersonSummary {
  status: 'pending' | 'accepted';
  direction: FriendshipDirection;
}
