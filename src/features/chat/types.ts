export type MessageKind = 'text' | 'image' | 'system';

export interface Conversation {
  id: string;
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
