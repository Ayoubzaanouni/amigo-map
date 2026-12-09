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
 * une position au plus toutes les 30 s et seulement après 50 m de déplacement.
 */
export const TRACKING_OPTIONS = {
  timeIntervalMs: 30_000,
  distanceIntervalM: 50,
} as const;

/** Au-delà, la position affichée est signalée comme ancienne. */
export const STALE_AFTER_MINUTES = 5;
