/** Durée d'un partage en minutes ; null = jusqu'à l'arrêt manuel. */
export type ShareDuration = 15 | 30 | 60 | 180 | 360 | 720 | 1440 | null;

export interface ActiveShare {
  id: string;
  startedAt: string;
  expiresAt: string | null;
  groupName: string | null;
  recipientCount: number;
  recipientNames: string[];
}

export interface LivePosition {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  lat: number;
  lng: number;
  accuracyM: number | null;
  recordedAt: string;
  expiresAt: string | null;
  /** Niveau de batterie (0–100) envoyé avec la position ; null si inconnu. */
  batteryLevel: number | null;
  batteryCharging: boolean | null;
}

export interface StartShareInput {
  recipientIds: string[];
  groupId: string | null;
  duration: ShareDuration;
}

export interface PositionSample {
  lat: number;
  lng: number;
  accuracyM: number | null;
  heading: number | null;
  speed: number | null;
  recordedAt: string;
  batteryLevel: number | null;
  batteryCharging: boolean | null;
}

export type TrackingMode = 'off' | 'foreground' | 'background';
