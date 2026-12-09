import { renderWithProviders, screen } from '@/test-utils/render';

import type { Message } from '../types';
import { MessageBubble } from './message-bubble';

const base: Message = {
  id: 'm1',
  senderId: 'u1',
  senderName: 'Bruno',
  senderAvatarUrl: null,
  kind: 'text',
  body: 'J’arrive !',
  imagePath: null,
  createdAt: '2026-12-09T19:45:00Z',
  deleted: false,
};

describe('<MessageBubble />', () => {
  it('affiche le message et son auteur', async () => {
    await renderWithProviders(<MessageBubble message={base} mine={false} showSender />);
    expect(screen.getByText('J’arrive !')).toBeTruthy();
    expect(screen.getByText('Bruno')).toBeTruthy();
  });

  it('masque le contenu d’un message supprimé', async () => {
    await renderWithProviders(
      <MessageBubble message={{ ...base, deleted: true, body: null }} mine showSender={false} />,
    );
    expect(screen.getByText('Message supprimé')).toBeTruthy();
  });

  it('affiche un message système centré, sans auteur', async () => {
    await renderWithProviders(
      <MessageBubble
        message={{ ...base, kind: 'system', senderId: null, body: 'Bruno participe à la sortie.' }}
        mine={false}
        showSender
      />,
    );
    expect(screen.getByText('Bruno participe à la sortie.')).toBeTruthy();
    expect(screen.queryByText('Bruno')).toBeNull();
  });
});
