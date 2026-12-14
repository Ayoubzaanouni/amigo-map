import type { HistoryPoint } from '../types';
import {
  dayLabel,
  dayRange,
  formatDistance,
  formatStay,
  historyDays,
  placeNameAt,
  toStops,
  trailBounds,
  trailDistance,
} from './history';

const point = (id: number, lat: number, lng: number, from: string, to: string): HistoryPoint => ({
  id,
  lat,
  lng,
  accuracyM: 10,
  arrivedAt: from,
  leftAt: to,
});

describe('historique des positions', () => {
  const now = new Date(2026, 11, 14, 15, 30);

  it('liste les jours consultables selon la conservation', () => {
    expect(historyDays(1, now).map((d) => d.getDate())).toEqual([14, 13]);
    expect(historyDays(7, now)).toHaveLength(8);
    expect(historyDays(30, now).at(-1)!.getMonth()).toBe(10);
  });

  it('nomme les jours', () => {
    expect(dayLabel(new Date(2026, 11, 14, 8), now)).toBe('Aujourd’hui');
    expect(dayLabel(new Date(2026, 11, 13, 23), now)).toBe('Hier');
    expect(dayLabel(new Date(2026, 11, 10), now)).toMatch(/10 déc/);
  });

  it('couvre une journée locale entière', () => {
    const { from, to } = dayRange(now);
    expect(new Date(from).getHours()).toBe(0);
    expect(Date.parse(to) - Date.parse(from)).toBe(24 * 3_600_000);
  });

  it('ne garde que les arrêts d’au moins 5 minutes', () => {
    const stops = toStops([
      point(1, 48.85, 2.35, '2026-12-14T08:00:00Z', '2026-12-14T09:10:00Z'),
      point(2, 48.86, 2.36, '2026-12-14T09:15:00Z', '2026-12-14T09:16:00Z'),
      point(3, 48.87, 2.37, '2026-12-14T09:30:00Z', '2026-12-14T09:35:00Z'),
    ]);
    expect(stops.map((s) => s.id)).toEqual([1, 3]);
    expect(stops[0]!.durationMs).toBe(70 * 60_000);
  });

  it('formate durées et distances', () => {
    expect(formatStay(30_000)).toBe('1 min');
    expect(formatStay(12 * 60_000)).toBe('12 min');
    expect(formatStay(120 * 60_000)).toBe('2 h');
    expect(formatStay(65 * 60_000)).toBe('1 h 05');
    expect(formatDistance(847)).toBe('850 m');
    expect(formatDistance(12_430)).toBe('12,4 km');
  });

  it('mesure le parcours et son emprise', () => {
    const points = [
      point(1, 48.85, 2.35, '2026-12-14T08:00:00Z', '2026-12-14T08:00:00Z'),
      point(2, 48.86, 2.35, '2026-12-14T08:10:00Z', '2026-12-14T08:10:00Z'),
    ];
    expect(Math.round(trailDistance(points))).toBe(1112);
    expect(trailDistance(points.slice(0, 1))).toBe(0);
    expect(trailBounds(points)).toEqual([2.35, 48.85, 2.35, 48.86]);
    expect(trailBounds([])).toBeNull();
  });

  it('reconnaît un lieu enregistré', () => {
    const places = [
      { name: 'Maison', lat: 48.85, lng: 2.35, radiusM: 150 },
      { name: 'Travail', lat: 48.9, lng: 2.4, radiusM: 300 },
    ];
    expect(placeNameAt({ lat: 48.8505, lng: 2.3505 }, places)).toBe('Maison');
    expect(placeNameAt({ lat: 48.87, lng: 2.37 }, places)).toBeNull();
  });
});
