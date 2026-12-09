import { formatShareEnd, isStale, toggleRecipient } from './share-time';

const now = new Date(2026, 11, 9, 14, 0, 0);

describe('durées de partage', () => {
  it('affiche la fin du partage', () => {
    expect(formatShareEnd(null, now)).toBe('jusqu’à l’arrêt manuel');
    expect(formatShareEnd(new Date(2026, 11, 9, 18, 30).toISOString(), now)).toBe('jusqu’à 18:30');
    expect(formatShareEnd(new Date(2026, 11, 10, 9, 15).toISOString(), now)).toBe(
      'jusqu’à demain 09:15',
    );
  });

  it('signale une position ancienne', () => {
    expect(isStale(new Date(2026, 11, 9, 13, 58).toISOString(), now)).toBe(false);
    expect(isStale(new Date(2026, 11, 9, 13, 50).toISOString(), now)).toBe(true);
  });

  it('ajoute ou retire un destinataire', () => {
    expect(toggleRecipient(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleRecipient(['a', 'b'], 'a')).toEqual(['b']);
  });
});
