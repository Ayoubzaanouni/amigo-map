/** Statut temporaire d'une personne (« 🍻 Dispo pour un verre »). */
export interface UserStatus {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  emoji: string;
  text: string | null;
  expiresAt: string;
  updatedAt: string;
}

export interface MyStatus {
  emoji: string;
  text: string | null;
  expiresAt: string;
}

export interface SetStatusInput {
  emoji: string;
  text: string | null;
  expiresAt: string;
  notifyFriends: boolean;
}

export type StatusDuration = '1h' | '3h' | 'tonight' | '24h';
