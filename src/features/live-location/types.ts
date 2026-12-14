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
  /** Bulle active : lat/lng sont le centre (décalé) d'une zone de ce rayon. */
  bubbleRadiusM: number | null;
  bubbleExpiresAt: string | null;
  /** La personne laisse voir son parcours depuis le début du partage. */
  trailVisible: boolean;
}

/** Sa propre bulle (position approximative temporaire). */
export interface MyBubble {
  radiusM: number;
  expiresAt: string;
}

export type BubbleRadius = 1000 | 3000 | 10000 | 25000;
export type BubbleHours = 1 | 3 | 6;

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
