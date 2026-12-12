import { formatStatusUntil, isStatusActive, statusExpiry, statusLabel } from './status-logic';

describe('statut', () => {
  const now = new Date(2026, 11, 12, 18, 30);

  it('calcule la date de fin', () => {
    expect(statusExpiry('1h', now)).toEqual(new Date(2026, 11, 12, 19, 30));
    expect(statusExpiry('3h', now)).toEqual(new Date(2026, 11, 12, 21, 30));
    expect(statusExpiry('24h', now)).toEqual(new Date(2026, 11, 13, 18, 30));
    expect(statusExpiry('tonight', now)).toEqual(new Date(2026, 11, 12, 23, 59));
  });

  it('« ce soir » juste avant minuit dure une heure', () => {
    const late = new Date(2026, 11, 12, 23, 45);
    expect(statusExpiry('tonight', late)).toEqual(new Date(2026, 11, 13, 0, 45));
  });

  it('formate la fin du statut', () => {
    expect(formatStatusUntil(new Date(2026, 11, 12, 23, 59).toISOString(), now)).toBe(
      'jusqu’à 23:59',
    );
    expect(formatStatusUntil(new Date(2026, 11, 13, 14, 0).toISOString(), now)).toBe(
      'jusqu’à demain 14:00',
    );
    expect(formatStatusUntil(new Date(2026, 11, 15, 9, 0).toISOString(), now)).toBe(
      'jusqu’au mardi 15 décembre',
    );
  });

  it('libellé et activité', () => {
    expect(statusLabel({ emoji: '🍻', text: 'Dispo' })).toBe('🍻 Dispo');
    expect(statusLabel({ emoji: '😴', text: null })).toBe('😴');
    expect(isStatusActive(new Date(2026, 11, 12, 19).toISOString(), now)).toBe(true);
    expect(isStatusActive(new Date(2026, 11, 12, 18).toISOString(), now)).toBe(false);
  });
});
