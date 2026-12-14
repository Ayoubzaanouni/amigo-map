import type { VisibleLocation } from '../types';
import {
  boundsOf,
  framingKey,
  directionsUrl,
  filterLocations,
  formatElapsed,
  formatPlace,
  markerColors,
} from './location-format';

const loc = (over: Partial<VisibleLocation>): VisibleLocation => ({
  userId: 'u',
  username: 'lea',
  displayName: 'Léa',
  avatarUrl: null,
  isMe: false,
  precision: 'city',
  city: 'Paris',
  region: null,
  country: 'France',
  countryCode: 'FR',
  lat: 48.85,
  lng: 2.35,
  addressLine: null,
  updatedAt: '2026-12-09T10:00:00Z',
  sharedGroupIds: [],
  ...over,
});

describe('formatage des localisations', () => {
  it('formate le lieu', () => {
    expect(formatPlace(loc({}))).toBe('Paris, France');
  });

  it.each([
    ['2026-12-09T10:00:20Z', 'à l’instant'],
    ['2026-12-09T10:05:00Z', 'il y a 5 min'],
    ['2026-12-09T13:00:00Z', 'il y a 3 h'],
    ['2026-12-11T10:00:00Z', 'il y a 2 j'],
  ])('durée écoulée jusqu’à %s → %s', (now, expected) => {
    expect(formatElapsed('2026-12-09T10:00:00Z', new Date(now))).toBe(expected);
  });

  it('utilise la couleur de chaque groupe commun (multi-groupes)', () => {
    expect(markerColors(['g1', 'g2'], { g1: '#111111', g2: '#222222' }, '#999999')).toEqual([
      '#111111',
      '#222222',
    ]);
    expect(markerColors([], { g1: '#111111' }, '#999999')).toEqual(['#999999']);
  });

  it('produit un lien d’itinéraire adapté à la plateforme', () => {
    expect(directionsUrl(1, 2, 'ios')).toBe('http://maps.apple.com/?daddr=1,2');
    expect(directionsUrl(1, 2, 'android')).toBe('geo:1,2?q=1,2');
  });

  it('calcule une emprise englobante', () => {
    expect(boundsOf([])).toBeNull();
    expect(
      boundsOf([
        { lat: 10, lng: 20 },
        { lat: 12, lng: 18 },
      ]),
    ).toEqual([17.5, 9.5, 20.5, 12.5]);
  });

  it('recherche un ami par nom, pseudo ou ville', () => {
    const list = [
      loc({ userId: 'a', displayName: 'Léa' }),
      loc({ userId: 'b', displayName: 'Marc', city: 'Lisbonne' }),
    ];
    expect(filterLocations(list, 'lis').map((l) => l.userId)).toEqual(['b']);
    expect(filterLocations(list, 'LÉA').map((l) => l.userId)).toEqual(['a']);
    expect(filterLocations(list, ' ')).toHaveLength(2);
  });

  it('ne recadre pas la carte quand quelqu’un se déplace', () => {
    const a = framingKey(null, [{ userId: 'b' }, { userId: 'a' }]);
    expect(a).toBe(framingKey(null, [{ userId: 'a' }, { userId: 'b' }]));
    expect(a).not.toBe(framingKey('g1', [{ userId: 'a' }, { userId: 'b' }]));
    expect(a).not.toBe(framingKey(null, [{ userId: 'a' }]));
  });
});
