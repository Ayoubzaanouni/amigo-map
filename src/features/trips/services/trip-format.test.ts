import type { Trip } from '../types';
import { formatDistance, formatDuration, isLate, tripSummary } from './trip-format';

const trip = (overrides: Partial<Trip> = {}): Trip => ({
  id: 't',
  ownerId: 'u',
  displayName: 'Léa',
  avatarUrl: null,
  isMine: false,
  destinationLabel: 'Maison',
  destLat: 48.86,
  destLng: 2.35,
  startedAt: new Date(2026, 11, 14, 23, 0).toISOString(),
  expectedArrivalAt: new Date(2026, 11, 14, 23, 40).toISOString(),
  remainingM: 1240,
  positionAt: null,
  ...overrides,
});

describe('trajet', () => {
  it('formate les distances et durées', () => {
    expect(formatDistance(843)).toBe('840 m');
    expect(formatDistance(1240)).toBe('1,2 km');
    expect(formatDistance(23_400)).toBe('23 km');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(90)).toBe('1 h 30');
    expect(formatDuration(60)).toBe('1 h');
  });

  it('résume un trajet à l’heure', () => {
    const now = new Date(2026, 11, 14, 23, 20);
    expect(isLate(trip(), now)).toBe(false);
    expect(tripSummary(trip(), now)).toBe('Encore 1,2 km · arrivée prévue vers 23:40');
  });

  it('signale un retard', () => {
    const now = new Date(2026, 11, 14, 23, 50);
    expect(isLate(trip(), now)).toBe(true);
    expect(tripSummary(trip({ remainingM: null }), now)).toBe(
      'Position en attente · en retard (prévu à 23:40)',
    );
  });
});
