/** Numéro d'urgence européen (fonctionne dans toute l'UE, même sans carte SIM). */
export const EMERGENCY_NUMBER = '112';

/** Durée de maintien du bouton SOS avant déclenchement (évite les déclenchements accidentels). */
export const SOS_HOLD_MS = 2000;

/** Durée du partage de position en direct démarré avec l'alerte (minutes). */
export const SOS_SHARE_MINUTES = 60;

export const MAX_EMERGENCY_CONTACTS = 10;

/** Alertes reçues encore actives (bandeau rouge sur la carte). */
export function activeReceivedAlerts<T extends { isMine: boolean; resolvedAt: string | null }>(
  alerts: readonly T[],
): T[] {
  return alerts.filter((a) => !a.isMine && a.resolvedAt === null);
}
