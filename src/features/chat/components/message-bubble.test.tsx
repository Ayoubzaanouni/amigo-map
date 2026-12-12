import { fireEvent, renderWithProviders, screen } from '@/test-utils/render';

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
  replyTo: null,
  reactions: [],
  poll: null,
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

  it('affiche le message cité par une réponse', async () => {
    await renderWithProviders(
      <MessageBubble
        message={{
          ...base,
          replyTo: {
            id: 'm0',
            available: true,
            senderName: 'Léa',
            kind: 'text',
            body: 'On part à 20 h',
          },
        }}
        mine={false}
        showSender
      />,
    );
    expect(screen.getByText('Léa')).toBeTruthy();
    expect(screen.getByText('On part à 20 h')).toBeTruthy();
  });

  it('indique une citation indisponible', async () => {
    await renderWithProviders(
      <MessageBubble
        message={{
          ...base,
          replyTo: { id: 'm0', available: false, senderName: null, kind: null, body: null },
        }}
        mine
        showSender={false}
      />,
    );
    expect(screen.getByText('Message indisponible')).toBeTruthy();
  });

  it('affiche les réactions et permet d’y répondre', async () => {
    const onReact = jest.fn();
    await renderWithProviders(
      <MessageBubble
        message={{
          ...base,
          reactions: [
            { emoji: '👍', count: 2, mine: true },
            { emoji: '😂', count: 1, mine: false },
          ],
        }}
        mine={false}
        showSender
        onReact={onReact}
      />,
    );
    expect(screen.getByText('2')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('😂 1'));
    expect(onReact).toHaveBeenCalledWith('😂');
  });

  it('affiche un sondage et transmet le vote', async () => {
    const onVote = jest.fn();
    await renderWithProviders(
      <MessageBubble
        message={{
          ...base,
          kind: 'poll',
          body: 'Quel soir ?',
          poll: {
            id: 'p1',
            question: 'Quel soir ?',
            allowMultiple: false,
            closed: false,
            mine: false,
            voterCount: 1,
            options: [
              { id: 'o1', label: 'Vendredi', votes: 1, mine: false, voters: ['Léa'] },
              { id: 'o2', label: 'Samedi', votes: 0, mine: false, voters: [] },
            ],
          },
        }}
        mine={false}
        showSender
        onVote={onVote}
      />,
    );
    expect(screen.getByText('Quel soir ?')).toBeTruthy();
    expect(screen.getByText('Un seul choix · 1 votant')).toBeTruthy();
    expect(screen.getByText('Léa')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Samedi, 0 voix'));
    expect(onVote).toHaveBeenCalledWith('o2');
  });
});
