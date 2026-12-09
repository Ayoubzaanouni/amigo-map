import type { ChatItem, Conversation, Message } from '../types';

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
    c.lastMessageKind === 'image' ? 'Photo' : (c.lastMessageBody ?? 'Message supprimé');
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
