import { eventFormSchema } from '../schemas/event-schemas';
import { formatCounts, formValuesToEventInput } from './event-format';

describe('formatage des sorties', () => {
  it('résume les réponses', () => {
    expect(formatCounts({ accepted: 3, maybe: 1, declined: 0, pending: 2 })).toBe(
      '3 participent · 1 peut-être · 2 en attente',
    );
    expect(formatCounts({ accepted: 0, maybe: 0, declined: 0, pending: 0 })).toBe('Aucun invité');
  });

  it('valide le formulaire', () => {
    const future = new Date(Date.now() + 86_400_000);
    const base = {
      title: 'Resto',
      description: '',
      placeName: '',
      place: null,
      endsAt: null,
      extraInfo: '',
    };
    expect(eventFormSchema.safeParse({ ...base, startsAt: future }).success).toBe(true);
    expect(eventFormSchema.safeParse({ ...base, startsAt: null }).success).toBe(false);
    expect(
      eventFormSchema.safeParse({ ...base, startsAt: new Date(Date.now() - 86_400_000) }).success,
    ).toBe(false);
    expect(
      eventFormSchema.safeParse({
        ...base,
        startsAt: future,
        endsAt: new Date(future.getTime() - 1000),
      }).success,
    ).toBe(false);
  });

  it('convertit le formulaire (champs vides → null, lieu géocodé conservé)', () => {
    const startsAt = new Date('2026-12-20T19:00:00Z');
    const input = formValuesToEventInput({
      title: ' Resto ',
      description: '',
      placeName: '',
      place: { name: '2 rue Roger', address: '2 rue Roger, Paris', lat: 48.8, lng: 2.3 },
      startsAt,
      endsAt: null,
      extraInfo: '  ',
    });
    expect(input).toEqual({
      title: 'Resto',
      description: null,
      place: { name: '2 rue Roger', address: '2 rue Roger, Paris', lat: 48.8, lng: 2.3 },
      startsAt,
      endsAt: null,
      extraInfo: null,
    });
  });
});
