import type { SavedPlace } from '../types';
import { regionsToWatch } from './geofence-regions';

const place = (id: string, recipientIds: string[]): SavedPlace => ({
  id,
  name: id,
  emoji: '🏠',
  lat: 48.85,
  lng: 2.35,
  radiusM: 150,
  recipientIds,
  recipientNames: [],
});

describe('zones de géorepérage', () => {
  it('ne surveille que les lieux avec au moins un destinataire', () => {
    expect(regionsToWatch([place('a', ['u1']), place('b', [])])).toEqual([
      {
        identifier: 'a',
        latitude: 48.85,
        longitude: 2.35,
        radius: 150,
        notifyOnEnter: true,
        notifyOnExit: true,
      },
    ]);
  });
});
