/** Trajet « Je rentre » en cours (le sien ou celui d'un proche). */
export interface Trip {
  id: string;
  ownerId: string;
  displayName: string;
  avatarUrl: string | null;
  isMine: boolean;
  destinationLabel: string;
  destLat: number;
  destLng: number;
  startedAt: string;
  expectedArrivalAt: string;
  /** Distance restante à vol d'oiseau (null tant qu'aucune position n'est reçue). */
  remainingM: number | null;
  /** Heure de réception de la dernière position. */
  positionAt: string | null;
}

export interface StartTripInput {
  recipientIds: string[];
  groupId: string | null;
  destinationLabel: string;
  destLat: number;
  destLng: number;
  expectedMinutes: number;
}
