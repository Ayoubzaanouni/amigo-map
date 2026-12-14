import type { LocationPrecision, VisibleLocation } from '../types';

export const PRECISION_LABELS: Record<LocationPrecision, string> = {
  city: 'Ville uniquement',
  precise: 'Adresse précise',
};

/** « Paris, France » / « Paris, Île-de-France, France » selon les données disponibles. */
export function formatPlace(location: Pick<VisibleLocation, 'city' | 'country'>): string {
  return [location.city, location.country].filter(Boolean).join(', ');
}

/** Durée écoulée lisible : « à l’instant », « il y a 5 min », « il y a 3 h », « il y a 2 j ». */
export function formatElapsed(iso: string, now: Date = new Date()): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'à l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return `il y a ${Math.round(hours / 24)} j`;
}

/**
 * Couleurs à afficher autour d'un marqueur : celles des groupes communs (dans
 * l'ordre des groupes), ou une couleur neutre si la personne n'est dans aucun
 * de mes groupes (ami direct).
 */
export function markerColors(
  sharedGroupIds: readonly string[],
  groupColors: Readonly<Record<string, string>>,
  fallback: string,
): string[] {
  const colors = sharedGroupIds.map((id) => groupColors[id]).filter((c): c is string => Boolean(c));
  return colors.length > 0 ? colors : [fallback];
}

/** Lien vers l'application de cartographie du téléphone (itinéraire). */
export function directionsUrl(
  lat: number,
  lng: number,
  platform: 'ios' | 'android' | string,
): string {
  return platform === 'ios'
    ? `http://maps.apple.com/?daddr=${lat},${lng}`
    : `geo:${lat},${lng}?q=${lat},${lng}`;
}

/** Emprise englobant des points, avec marge ; null si aucun point. */
export function boundsOf(
  points: readonly { lat: number; lng: number }[],
): [west: number, south: number, east: number, north: number] | null {
  if (points.length === 0) return null;
  const lngs = points.map((p) => p.lng);
  const lats = points.map((p) => p.lat);
  const pad = 0.5;
  return [
    Math.min(...lngs) - pad,
    Math.min(...lats) - pad,
    Math.max(...lngs) + pad,
    Math.max(...lats) + pad,
  ];
}

/** Filtre local par nom, pseudo ou ville (recherche d'un ami sur la carte). */
export function filterLocations(
  locations: readonly VisibleLocation[],
  query: string,
): VisibleLocation[] {
  const q = query.trim().toLocaleLowerCase('fr');
  if (!q) return [...locations];
  return locations.filter((l) =>
    [l.displayName, l.username, l.city, l.country].some((v) =>
      v?.toLocaleLowerCase('fr').includes(q),
    ),
  );
}

/**
 * Clé de cadrage de la carte : ne change que si le filtre ou l'ensemble des
 * personnes visibles change, pas quand quelqu'un se déplace. Sans elle, la
 * carte se recadrait à chaque position reçue en direct.
 */
export function framingKey(groupId: string | null, people: readonly { userId: string }[]): string {
  return `${groupId ?? 'all'}|${people
    .map((p) => p.userId)
    .sort()
    .join(',')}`;
}
