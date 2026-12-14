import type { BubbleHours, BubbleRadius } from '../types';

export const BUBBLE_RADII: readonly { value: BubbleRadius; label: string }[] = [
  { value: 1000, label: '1 km' },
  { value: 3000, label: '3 km' },
  { value: 10000, label: '10 km' },
  { value: 25000, label: '25 km' },
];

export const BUBBLE_HOURS: readonly { value: BubbleHours; label: string }[] = [
  { value: 1, label: '1 h' },
  { value: 3, label: '3 h' },
  { value: 6, label: '6 h' },
];

export function formatRadius(meters: number): string {
  return meters >= 1000 ? `${Math.round(meters / 1000)} km` : `${meters} m`;
}

/**
 * Polygone (GeoJSON) approchant un cercle de `radiusM` mètres autour d'un
 * point, pour dessiner une bulle sur la carte.
 */
export function circlePolygon(
  lat: number,
  lng: number,
  radiusM: number,
  steps = 64,
): GeoJSON.Polygon {
  const coordinates: [number, number][] = [];
  const latRad = (lat * Math.PI) / 180;
  for (let i = 0; i <= steps; i += 1) {
    const angle = (2 * Math.PI * i) / steps;
    const dLat = (radiusM * Math.cos(angle)) / 111_320;
    const dLng = (radiusM * Math.sin(angle)) / (111_320 * Math.max(Math.cos(latRad), 0.01));
    coordinates.push([lng + dLng, lat + dLat]);
  }
  return { type: 'Polygon', coordinates: [coordinates] };
}
