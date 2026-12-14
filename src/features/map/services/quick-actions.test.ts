import { quickActionSections } from './quick-actions';

describe('actions rapides', () => {
  const idle = { sharing: false, onTrip: false, hasStatus: false };

  it('propose toutes les actions, chacune une seule fois', () => {
    const keys = quickActionSections(idle).flatMap((s) => s.actions.map((a) => a.key));
    expect(keys).toEqual([
      'trip',
      'live',
      'check-in',
      'history',
      'status',
      'event',
      'message',
      'friend',
      'places',
      'location',
    ]);
  });

  it('montre ce qui est en cours', () => {
    const active = quickActionSections({ sharing: true, onTrip: true, hasStatus: true })
      .flatMap((s) => s.actions)
      .filter((a) => ['trip', 'live', 'status'].includes(a.key));
    expect(active.map((a) => a.label)).toEqual(['Mon trajet', 'Mon partage', 'Mon statut']);
    expect(quickActionSections(idle)[0]!.actions[0]!.label).toBe('Je rentre');
  });
});
