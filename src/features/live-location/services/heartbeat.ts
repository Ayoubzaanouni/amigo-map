import { TRACKING_OPTIONS } from '../constants';

export interface SentPoint {
  lat: number;
  lng: number;
  /** Heure d'envoi (ms). */
  at: number;
}

/** Distance à vol d'oiseau en mètres (formule de haversine). */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/**
 * Faut-il envoyer cette position ? Oui après un déplacement suffisant, ou
 * quand le dernier envoi est assez ancien (signal de vie à l'arrêt : sans lui,
 * un téléphone immobile passerait pour éteint et déclencherait l'alerte
 * « position perdue » chez les proches).
 */
export function shouldSendPosition(
  last: SentPoint | null,
  next: { lat: number; lng: number },
  now: number,
): boolean {
  if (!last) return true;
  if (now - last.at >= TRACKING_OPTIONS.heartbeatMs) return true;
  return distanceMeters(last, next) >= TRACKING_OPTIONS.distanceIntervalM;
}
