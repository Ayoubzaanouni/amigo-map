import type { ShareDuration } from './types';

export const DURATION_OPTIONS: readonly { value: ShareDuration; label: string }[] = [
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 60, label: '1 h' },
  { value: 180, label: '3 h' },
  { value: 360, label: '6 h' },
  { value: 720, label: '12 h' },
  { value: 1440, label: '24 h' },
  { value: null, label: 'Jusqu’à l’arrêt' },
];

/**
 * Réglages économes en batterie : précision « équilibrée » (réseau + GPS),
 * une lecture toutes les 30 s, mais un envoi seulement après 50 m de
 * déplacement ou, à l'arrêt, toutes les 4 minutes (signal de vie : le serveur
 * prévient les proches après 15 minutes sans aucune position).
 */
export const TRACKING_OPTIONS = {
  timeIntervalMs: 30_000,
  distanceIntervalM: 50,
  heartbeatMs: 4 * 60_000,
} as const;

/** Au-delà, la position affichée est signalée comme ancienne. */
export const STALE_AFTER_MINUTES = 5;
