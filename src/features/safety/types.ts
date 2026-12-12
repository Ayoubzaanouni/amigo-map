export interface EmergencyContact {
  direction: 'mine' | 'of';
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
}

export interface SosAlert {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  lat: number | null;
  lng: number | null;
  accuracyM: number | null;
  message: string | null;
  createdAt: string;
  resolvedAt: string | null;
  isMine: boolean;
}
