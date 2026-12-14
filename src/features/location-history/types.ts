/** Durée de conservation de l'historique, en jours. */
export type RetentionDays = 1 | 7 | 30;

export interface HistorySettings {
  retentionDays: RetentionDays;
  /** Les personnes qui voient la position en direct voient aussi le parcours. */
  shareTrail: boolean;
}

/** Un lieu de l'historique : positions fusionnées sur place, avec arrivée et départ. */
export interface HistoryPoint {
  id: number;
  lat: number;
  lng: number;
  accuracyM: number | null;
  arrivedAt: string;
  leftAt: string;
}

/** Arrêt : un lieu où la personne est restée un moment. */
export interface HistoryStop {
  id: number;
  lat: number;
  lng: number;
  arrivedAt: string;
  leftAt: string;
  durationMs: number;
}
