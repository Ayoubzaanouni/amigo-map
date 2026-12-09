import { renderWithProviders, screen } from '@/test-utils/render';

import type { EventSummary } from '../types';
import { EventCard } from './event-card';

const event: EventSummary = {
  id: 'e1',
  title: 'Dîner au Marais',
  place: { name: 'Chez Janou', address: null, lat: null, lng: null },
  startsAt: '2026-12-12T19:00:00Z',
  endsAt: null,
  cancelled: false,
  organizerId: 'o',
  organizerName: 'Alice',
  organizerAvatarUrl: null,
  groupId: 'g',
  groupName: 'Amis de Paris',
  groupColor: '#208AEF',
  myStatus: 'maybe',
  counts: { accepted: 2, maybe: 1, declined: 0, pending: 1 },
};

describe('<EventCard />', () => {
  it('affiche le titre, le lieu, ma réponse et le résumé des réponses', async () => {
    await renderWithProviders(<EventCard event={event} />);
    expect(screen.getByText('Dîner au Marais')).toBeTruthy();
    expect(screen.getByText('Chez Janou')).toBeTruthy();
    expect(screen.getByText('Peut-être')).toBeTruthy();
    expect(
      screen.getByText(/Par Alice · Amis de Paris · 2 participent · 1 peut-être · 1 en attente/),
    ).toBeTruthy();
  });

  it('signale une sortie annulée', async () => {
    await renderWithProviders(<EventCard event={{ ...event, cancelled: true }} />);
    expect(screen.getByText('Annulée')).toBeTruthy();
  });
});
