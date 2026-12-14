import type { Trip } from '../types';

/** Durées proposées pour l'arrivée prévue (minutes). */
export const TRIP_DURATIONS: readonly number[] = [10, 15, 20, 30, 45, 60, 90];

/** Prolongations proposées (minutes). */
export const TRIP_EXTENSIONS: readonly number[] = [10, 15, 30];

/** Le serveur prévient les proches 10 min après l'heure prévue. */
export const LATE_GRACE_MINUTES = 10;

const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

/** « 850 m », « 1,2 km », « 12 km ». */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  const km = meters / 1000;
  return `${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`;
}

/** « Arrivée prévue vers 23:40 ». */
export function formatEta(expectedArrivalAt: string): string {
  return `Arrivée prévue vers ${time.format(new Date(expectedArrivalAt))}`;
}

/** En retard : l'heure prévue est dépassée. */
export function isLate(trip: Pick<Trip, 'expectedArrivalAt'>, now: Date = new Date()): boolean {
  return new Date(trip.expectedArrivalAt).getTime() < now.getTime();
}

/** Ligne d'état : distance restante, heure prévue ou retard. */
export function tripSummary(trip: Trip, now: Date = new Date()): string {
  const parts = [
    trip.remainingM === null ? 'Position en attente' : `Encore ${formatDistance(trip.remainingM)}`,
    isLate(trip, now)
      ? `en retard (prévu à ${time.format(new Date(trip.expectedArrivalAt))})`
      : formatEta(trip.expectedArrivalAt).toLowerCase(),
  ];
  return parts.join(' · ');
}
