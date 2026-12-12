export type MessageKind = 'text' | 'image' | 'system';

export type ConversationType = 'event' | 'group' | 'direct';

export interface Conversation {
  id: string;
  type: ConversationType;
  title: string;
  eventId: string | null;
  eventStartsAt: string | null;
  eventCancelled: boolean;
  lastMessageAt: string | null;
  lastMessageKind: MessageKind | null;
  lastMessageBody: string | null;
  lastSenderName: string | null;
  unreadCount: number;
  muted: boolean;
  memberCount: number;
  groupId: string | null;
  /** Autre personne d'une discussion privée. */
  peerUserId: string | null;
  /** Photo de l'autre personne (privée) ou image du groupe. */
  avatarUrl: string | null;
  groupColor: string | null;
}

/** Réactions proposées (une par personne et par message). */
export const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🎉'] as const;

export interface MessageReaction {
  emoji: string;
  count: number;
  /** La personne connectée a choisi cet emoji. */
  mine: boolean;
}

/** Message cité par une réponse. */
export interface MessageQuote {
  id: string;
  /** Faux si le message cité a été supprimé, masqué ou écrit par une personne bloquée. */
  available: boolean;
  senderName: string | null;
  kind: MessageKind | null;
  body: string | null;
}

export interface Message {
  id: string;
  senderId: string | null;
  senderName: string | null;
  senderAvatarUrl: string | null;
  kind: MessageKind;
  body: string | null;
  imagePath: string | null;
  createdAt: string;
  deleted: boolean;
  replyTo: MessageQuote | null;
  reactions: MessageReaction[];
}

export interface ConversationMember {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  eventStatus: string | null;
}

/** Élément de la liste du chat (affichée en ordre inversé : plus récent en bas). */
export type ChatItem =
  | { type: 'message'; key: string; message: Message; showSender: boolean }
  | { type: 'day'; key: string; label: string };
