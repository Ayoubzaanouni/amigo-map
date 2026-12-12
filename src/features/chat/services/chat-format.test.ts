import type { Conversation, Message, Poll } from '../types';
import {
  applyPollVote,
  buildChatItems,
  cleanPollOptions,
  conversationPreview,
  dayLabel,
  mergeMessages,
  nextPollSelection,
  pollShare,
  quoteText,
  toggleReaction,
} from './chat-format';

const msg = (
  id: string,
  createdAt: string,
  senderId: string | null = 'a',
  kind: Message['kind'] = 'text',
): Message => ({
  id,
  senderId,
  senderName: senderId,
  senderAvatarUrl: null,
  kind,
  body: id,
  imagePath: null,
  createdAt,
  deleted: false,
  replyTo: null,
  reactions: [],
  poll: null,
});

const now = new Date(2026, 11, 9, 15, 0);

describe('mise en forme du chat', () => {
  it('libellés de jour', () => {
    expect(dayLabel(new Date(2026, 11, 9, 8).toISOString(), now)).toBe('Aujourd’hui');
    expect(dayLabel(new Date(2026, 11, 8, 23).toISOString(), now)).toBe('Hier');
  });

  it('fusionne les pages sans doublon, du plus récent au plus ancien', () => {
    const merged = mergeMessages([
      [msg('3', '2026-12-09T10:03:00Z'), msg('2', '2026-12-09T10:02:00Z')],
      [msg('2', '2026-12-09T10:02:00Z'), msg('1', '2026-12-09T10:01:00Z')],
    ]);
    expect(merged.map((m) => m.id)).toEqual(['3', '2', '1']);
  });

  it('regroupe les messages consécutifs et insère les séparateurs de jour', () => {
    const items = buildChatItems(
      [
        msg('3', new Date(2026, 11, 9, 10, 2).toISOString(), 'a'),
        msg('2', new Date(2026, 11, 9, 10, 1).toISOString(), 'a'),
        msg('1', new Date(2026, 11, 8, 20, 0).toISOString(), 'b'),
      ],
      now,
    );
    expect(
      items.map((i) => (i.type === 'day' ? `[${i.label}]` : `${i.key}${i.showSender ? '*' : ''}`)),
    ).toEqual(['3', '2*', '[Aujourd’hui]', '1*', '[Hier]']);
  });

  it('aperçu du dernier message', () => {
    const base: Conversation = {
      id: 'c',
      title: 'T',
      eventId: null,
      eventStartsAt: null,
      eventCancelled: false,
      lastMessageAt: null,
      lastMessageKind: null,
      lastMessageBody: null,
      lastSenderName: null,
      unreadCount: 0,
      muted: false,
      memberCount: 2,
      type: 'event',
      groupId: null,
      peerUserId: null,
      avatarUrl: null,
      groupColor: null,
    };
    expect(conversationPreview(base)).toBe('Aucun message');
    expect(conversationPreview({ ...base, lastMessageKind: 'image', lastSenderName: 'Léa' })).toBe(
      'Léa : Photo',
    );
    expect(
      conversationPreview({
        ...base,
        lastMessageKind: 'text',
        lastMessageBody: 'Salut',
        lastSenderName: 'Léa',
      }),
    ).toBe('Léa : Salut');
  });

  it('texte d’une citation', () => {
    expect(quoteText({ available: false, kind: 'text', body: null })).toBe('Message indisponible');
    expect(quoteText({ available: true, kind: 'image', body: null })).toBe('Photo');
    expect(quoteText({ available: true, kind: 'text', body: 'Salut' })).toBe('Salut');
    expect(quoteText({ available: true, kind: 'text', body: 'x'.repeat(200) })).toHaveLength(120);
  });

  describe('réactions (mise à jour optimiste)', () => {
    it('ajoute une réaction', () => {
      expect(toggleReaction([], '👍')).toEqual([{ emoji: '👍', count: 1, mine: true }]);
      expect(toggleReaction([{ emoji: '👍', count: 2, mine: false }], '👍')).toEqual([
        { emoji: '👍', count: 3, mine: true },
      ]);
    });

    it('retire la réaction quand on choisit le même emoji', () => {
      expect(toggleReaction([{ emoji: '👍', count: 1, mine: true }], '👍')).toEqual([]);
      expect(toggleReaction([{ emoji: '👍', count: 2, mine: true }], '👍')).toEqual([
        { emoji: '👍', count: 1, mine: false },
      ]);
    });

    it('remplace la réaction par un autre emoji', () => {
      expect(
        toggleReaction(
          [
            { emoji: '👍', count: 1, mine: true },
            { emoji: '🎉', count: 1, mine: false },
          ],
          '🎉',
        ),
      ).toEqual([{ emoji: '🎉', count: 2, mine: true }]);
    });
  });

  describe('sondages', () => {
    const poll = (allowMultiple: boolean, mine: string[] = []): Poll => ({
      id: 'p',
      question: 'Quand ?',
      allowMultiple,
      closed: false,
      mine: false,
      voterCount: 1 + (mine.length > 0 ? 1 : 0),
      options: ['a', 'b', 'c'].map((id) => ({
        id,
        label: id,
        votes: (id === 'a' ? 1 : 0) + (mine.includes(id) ? 1 : 0),
        mine: mine.includes(id),
        voters: [...(id === 'a' ? ['Léa'] : []), ...(mine.includes(id) ? ['Moi'] : [])],
      })),
    });

    it('choix unique : remplace ou retire', () => {
      expect(nextPollSelection(poll(false), 'b')).toEqual(['b']);
      expect(nextPollSelection(poll(false, ['b']), 'c')).toEqual(['c']);
      expect(nextPollSelection(poll(false, ['b']), 'b')).toEqual([]);
    });

    it('choix multiple : bascule l’option', () => {
      expect(nextPollSelection(poll(true, ['a']), 'b')).toEqual(['a', 'b']);
      expect(nextPollSelection(poll(true, ['a', 'b']), 'a')).toEqual(['b']);
    });

    it('applique un vote localement', () => {
      const voted = applyPollVote(poll(false), ['a'], 'Moi');
      expect(voted.voterCount).toBe(2);
      expect(voted.options[0]).toMatchObject({ votes: 2, mine: true, voters: ['Léa', 'Moi'] });

      const moved = applyPollVote(poll(false, ['a']), ['b'], 'Moi');
      expect(moved.voterCount).toBe(2);
      expect(moved.options[0]).toMatchObject({ votes: 1, mine: false, voters: ['Léa'] });
      expect(moved.options[1]).toMatchObject({ votes: 1, mine: true, voters: ['Moi'] });

      const withdrawn = applyPollVote(poll(false, ['b']), [], 'Moi');
      expect(withdrawn.voterCount).toBe(1);
    });

    it('part des votants', () => {
      expect(pollShare(poll(false), 1)).toBe(100);
      expect(pollShare({ ...poll(false), voterCount: 0 }, 0)).toBe(0);
      expect(pollShare({ ...poll(false), voterCount: 3 }, 1)).toBe(33);
    });

    it('nettoie les options', () => {
      expect(cleanPollOptions([' Pizza ', '', 'pizza', 'Sushi'])).toEqual(['Pizza', 'Sushi']);
    });

    it('aperçu et citation d’un sondage', () => {
      expect(quoteText({ available: true, kind: 'poll', body: 'Quand ?' })).toBe(
        'Sondage : Quand ?',
      );
    });
  });
});
