import { distanceMeters } from './heartbeat';
import { circlePolygon, formatRadius } from './bubble';

describe('bulle', () => {
  it('formate le rayon', () => {
    expect(formatRadius(3000)).toBe('3 km');
    expect(formatRadius(500)).toBe('500 m');
  });

  it('dessine un cercle fermé au bon rayon', () => {
    const polygon = circlePolygon(48.85, 2.35, 3000, 32);
    const ring = polygon.coordinates[0]!;
    expect(ring).toHaveLength(33);
    expect(ring[0]).toEqual(ring[32]);
    for (const [lng, lat] of ring) {
      expect(
        Math.abs(distanceMeters({ lat: 48.85, lng: 2.35 }, { lat: lat!, lng: lng! }) - 3000),
      ).toBeLessThan(30);
    }
  });
});
