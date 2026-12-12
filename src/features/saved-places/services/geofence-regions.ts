import type { SavedPlace } from '../types';

export const PLACE_EMOJIS = ['🏠', '🏢', '🏫', '🏋️', '❤️', '☕', '📍'] as const;
export const RADIUS_OPTIONS = [100, 200, 500] as const;
export const MAX_PLACES = 10;

export interface GeofenceRegion {
  identifier: string;
  latitude: number;
  longitude: number;
  radius: number;
  notifyOnEnter: boolean;
  notifyOnExit: boolean;
}

/**
 * Zones à surveiller : seulement les lieux qui ont au moins un destinataire
 * (inutile de solliciter le GPS sinon). iOS limite à 20 zones par app.
 */
export function regionsToWatch(places: readonly SavedPlace[]): GeofenceRegion[] {
  return places
    .filter((p) => p.recipientIds.length > 0)
    .slice(0, 20)
    .map((p) => ({
      identifier: p.id,
      latitude: p.lat,
      longitude: p.lng,
      radius: p.radiusM,
      notifyOnEnter: true,
      notifyOnExit: true,
    }));
}
