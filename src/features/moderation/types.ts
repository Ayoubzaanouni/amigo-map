export type ReportReason = 'spam' | 'harassment' | 'inappropriate' | 'impersonation' | 'other';

export interface BlockedUser {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

/** Personne concernée par une action de modération. */
export interface ModerationTarget {
  userId: string;
  displayName: string;
  /** Message signalé (depuis une conversation). */
  messageId?: string;
}
