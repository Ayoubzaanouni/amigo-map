import type {
  ChatItem,
  Conversation,
  Message,
  MessageQuote,
  MessageReaction,
  Poll,
} from '../types';

const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

export function formatMessageTime(iso: string): string {
  return time.format(new Date(iso));
}

/** « Aujourd’hui », « Hier » ou « mardi 9 décembre ». */
export function dayLabel(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOf(now) - startOf(d)) / 86_400_000);
  if (diffDays === 0) return 'Aujourd’hui';
  if (diffDays === 1) return 'Hier';
  return day.format(d);
}

/** Aperçu du dernier message dans la liste des conversations. */
export function conversationPreview(c: Conversation): string {
  if (!c.lastMessageKind) return 'Aucun message';
  if (c.lastMessageKind === 'system') return c.lastMessageBody ?? '';
  const content =
    c.lastMessageKind === 'image'
      ? 'Photo'
      : c.lastMessageBody === null
        ? 'Message supprimé'
        : c.lastMessageKind === 'poll'
          ? `Sondage : ${c.lastMessageBody}`
          : c.lastMessageBody;
  return c.lastSenderName ? `${c.lastSenderName} : ${content}` : content;
}

/** Fusionne des pages de messages (du plus récent au plus ancien), sans doublon. */
export function mergeMessages(pages: readonly (readonly Message[])[]): Message[] {
  const seen = new Set<string>();
  const merged: Message[] = [];
  for (const page of pages) {
    for (const m of page) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        merged.push(m);
      }
    }
  }
  return merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Construit la liste affichée (inversée) : séparateurs de jour, et nom de
 * l'auteur affiché seulement au début d'une série de messages consécutifs.
 */
export function buildChatItems(
  messagesNewestFirst: readonly Message[],
  now: Date = new Date(),
): ChatItem[] {
  const items: ChatItem[] = [];
  messagesNewestFirst.forEach((message, index) => {
    const older = messagesNewestFirst[index + 1];
    const showSender =
      message.kind !== 'system' &&
      (!older || older.senderId !== message.senderId || older.kind === 'system');
    items.push({ type: 'message', key: message.id, message, showSender });
    const label = dayLabel(message.createdAt, now);
    if (!older || dayLabel(older.createdAt, now) !== label) {
      items.push({ type: 'day', key: `day-${message.id}`, label });
    }
  });
  return items;
}

/** Texte court d'un message cité (bandeau de réponse). */
export function quoteText(quote: Pick<MessageQuote, 'available' | 'kind' | 'body'>): string {
  if (!quote.available) return 'Message indisponible';
  if (quote.body) {
    const text = quote.kind === 'poll' ? `Sondage : ${quote.body}` : quote.body;
    return text.length > 120 ? `${text.slice(0, 119)}…` : text;
  }
  return quote.kind === 'image' ? 'Photo' : '';
}

/**
 * Applique localement un appui sur un emoji (mise à jour optimiste) : une
 * seule réaction par personne, le même emoji la retire, un autre la remplace.
 */
export function toggleReaction(
  reactions: readonly MessageReaction[],
  emoji: string,
): MessageReaction[] {
  const previous = reactions.find((r) => r.mine)?.emoji;
  const next = reactions
    .map((r) => (r.mine ? { ...r, count: r.count - 1, mine: false } : r))
    .filter((r) => r.count > 0);
  if (previous === emoji) return next;
  const existing = next.find((r) => r.emoji === emoji);
  if (existing) {
    return next.map((r) => (r.emoji === emoji ? { ...r, count: r.count + 1, mine: true } : r));
  }
  return [...next, { emoji, count: 1, mine: true }];
}

/**
 * Nouvelle sélection après un appui sur une option : choix unique (un autre
 * choix remplace, le même retire) ou multiple (bascule de l'option).
 */
export function nextPollSelection(poll: Poll, optionId: string): string[] {
  const selected = poll.options.filter((o) => o.mine).map((o) => o.id);
  if (selected.includes(optionId)) return selected.filter((id) => id !== optionId);
  return poll.allowMultiple ? [...selected, optionId] : [optionId];
}

/** Applique localement un vote (mise à jour optimiste). */
export function applyPollVote(poll: Poll, optionIds: readonly string[], voterName: string): Poll {
  const hadVoted = poll.options.some((o) => o.mine);
  const options = poll.options.map((o) => {
    const wasMine = o.mine;
    const isMine = optionIds.includes(o.id);
    if (wasMine === isMine) return o;
    return isMine
      ? { ...o, mine: true, votes: o.votes + 1, voters: [...o.voters, voterName] }
      : {
          ...o,
          mine: false,
          votes: o.votes - 1,
          voters: removeOnce(o.voters, voterName),
        };
  });
  const votesNow = optionIds.length > 0;
  const voterCount = poll.voterCount + (votesNow && !hadVoted ? 1 : !votesNow && hadVoted ? -1 : 0);
  return { ...poll, options, voterCount };
}

function removeOnce(list: readonly string[], value: string): string[] {
  const index = list.lastIndexOf(value);
  return index === -1 ? [...list] : [...list.slice(0, index), ...list.slice(index + 1)];
}

/** Part des votants ayant choisi l'option (0–100, arrondi). */
export function pollShare(poll: Poll, votes: number): number {
  return poll.voterCount === 0 ? 0 : Math.round((votes / poll.voterCount) * 100);
}

/** Valide et nettoie les options saisies : non vides, sans doublon. */
export function cleanPollOptions(options: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of options) {
    const label = raw.trim();
    const key = label.toLocaleLowerCase('fr-FR');
    if (label && !seen.has(key)) {
      seen.add(key);
      result.push(label);
    }
  }
  return result;
}
