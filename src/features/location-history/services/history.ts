import { distanceMeters } from '@/features/live-location';

import type { HistoryPoint, HistoryStop, RetentionDays } from '../types';

export const RETENTION_OPTIONS: readonly { value: RetentionDays; label: string }[] = [
  { value: 1, label: '24 h' },
  { value: 7, label: '7 jours' },
  { value: 30, label: '30 jours' },
];

/** En dessous, un passage n'est pas un arrêt (feu rouge, bouchon…). */
export const MIN_STOP_MS = 5 * 60_000;

const MINUTE = 60_000;
const weekday = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Début et fin (exclue) d'une journée locale. */
export function dayRange(day: Date): { from: string; to: string } {
  const from = startOfDay(day);
  const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

/** Jours consultables, du plus récent au plus ancien (aujourd'hui compris). */
export function historyDays(retentionDays: RetentionDays, now: Date = new Date()): Date[] {
  const today = startOfDay(now);
  return Array.from(
    { length: retentionDays + 1 },
    (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - i),
  );
}

export function dayLabel(day: Date, now: Date = new Date()): string {
  const diff = Math.round((startOfDay(now).getTime() - startOfDay(day).getTime()) / 86_400_000);
  if (diff === 0) return 'Aujourd’hui';
  if (diff === 1) return 'Hier';
  return weekday.format(day);
}

export function formatTime(iso: string): string {
  return time.format(new Date(iso));
}

/** « 12 min », « 2 h », « 1 h 05 ». */
export function formatStay(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / MINUTE));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`;
}

/** « 850 m », « 12,4 km ». */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;
}

/** Lieux où la personne est restée au moins MIN_STOP_MS, dans l'ordre. */
export function toStops(points: readonly HistoryPoint[]): HistoryStop[] {
  return points
    .map((p) => ({
      id: p.id,
      lat: p.lat,
      lng: p.lng,
      arrivedAt: p.arrivedAt,
      leftAt: p.leftAt,
      durationMs: Date.parse(p.leftAt) - Date.parse(p.arrivedAt),
    }))
    .filter((s) => s.durationMs >= MIN_STOP_MS);
}

/** Distance parcourue (à vol d'oiseau entre points successifs). */
export function trailDistance(points: readonly HistoryPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distanceMeters(points[i - 1]!, points[i]!);
  }
  return total;
}

/** Coordonnées [lng, lat] du tracé. */
export function trailCoordinates(points: readonly HistoryPoint[]): [number, number][] {
  return points.map((p) => [p.lng, p.lat]);
}

/** Emprise [ouest, sud, est, nord] des points, ou null sans point. */
export function trailBounds(
  points: readonly { lat: number; lng: number }[],
): [number, number, number, number] | null {
  if (points.length === 0) return null;
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

/** Nom du lieu enregistré qui contient l'arrêt (le plus proche), s'il y en a un. */
export function placeNameAt(
  stop: { lat: number; lng: number },
  places: readonly { name: string; lat: number; lng: number; radiusM: number }[],
): string | null {
  let best: { name: string; distance: number } | null = null;
  for (const place of places) {
    const distance = distanceMeters(stop, place);
    if (distance <= place.radiusM && (!best || distance < best.distance)) {
      best = { name: place.name, distance };
    }
  }
  return best?.name ?? null;
}
