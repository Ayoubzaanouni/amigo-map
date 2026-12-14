// API publique de la feature « chat ».
export { Composer } from './components/composer';
export { MessageBubble } from './components/message-bubble';
export { chatRepository } from './repositories/chat-repository';
export {
  chatKeys,
  useClosePoll,
  useCreatePoll,
  useConversationMembers,
  useConversations,
  useDeleteMessage,
  useEventConversation,
  useMarkConversationRead,
  useMessages,
  useOpenConversation,
  useSendImage,
  useSendMessage,
  useSignedImageUrls,
  useToggleMute,
  useToggleReaction,
  useTotalUnread,
  useVotePoll,
} from './hooks/use-chat';
export * from './services/chat-format';
export type {
  ChatItem,
  Conversation,
  ConversationMember,
  ConversationType,
  Message,
  MessageQuote,
  MessageReaction,
  Poll,
  PollOption,
} from './types';
export { POLL_MAX_OPTIONS, POLL_MIN_OPTIONS, REACTION_EMOJIS } from './types';
