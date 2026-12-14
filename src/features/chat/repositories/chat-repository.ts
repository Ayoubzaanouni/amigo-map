import * as Crypto from 'expo-crypto';

import { AppError } from '@/errors';
import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';
import type { PreparedImage } from '@/services/images';

import type { Conversation, ConversationMember, Message, MessageReaction, Poll } from '../types';

const BUCKET = 'chat-images';
export const MESSAGES_PAGE_SIZE = 50;

export interface ChatRepository {
  listConversations(): Promise<Conversation[]>;
  listMembers(conversationId: string): Promise<ConversationMember[]>;
  listMessages(conversationId: string, before?: string): Promise<Message[]>;
  sendText(conversationId: string, body: string, replyToId?: string): Promise<void>;
  createPoll(
    conversationId: string,
    input: { question: string; options: string[]; allowMultiple: boolean },
  ): Promise<void>;
  /** Remplace ses votes par la sélection (vide = retirer son vote). */
  votePoll(pollId: string, optionIds: string[]): Promise<void>;
  closePoll(pollId: string): Promise<void>;
  /** Ajoute, remplace ou retire (même emoji) sa réaction à un message. */
  toggleReaction(messageId: string, emoji: string): Promise<void>;
  sendImage(
    conversationId: string,
    userId: string,
    image: PreparedImage,
    caption?: string,
  ): Promise<void>;
  deleteMessage(messageId: string): Promise<void>;
  markRead(conversationId: string): Promise<void>;
  setMuted(conversationId: string, userId: string, muted: boolean): Promise<void>;
  findEventConversation(eventId: string): Promise<string | null>;
  /** Discussion privée avec une personne (créée si besoin). */
  openDirect(userId: string): Promise<string>;
  /** Discussion d'un groupe (créée si besoin). */
  openGroup(groupId: string): Promise<string>;
  /** URL signées (1 h) des images d'une conversation (bucket privé). */
  signImageUrls(paths: string[]): Promise<Record<string, string>>;
  /** Temps réel : nouveaux messages des conversations visibles (RLS). */
  subscribe(onChange: (conversationId: string) => void, conversationId?: string): () => void;
}

export function createChatRepository(getClient: () => AppSupabaseClient): ChatRepository {
  return {
    async listConversations() {
      const rows = await unwrap(() => getClient().rpc('list_my_conversations'));
      return (rows ?? []).map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        eventId: r.event_id,
        eventStartsAt: r.event_starts_at,
        eventCancelled: r.event_cancelled ?? false,
        lastMessageAt: r.last_message_at,
        lastMessageKind: r.last_message_kind,
        lastMessageBody: r.last_message_body,
        lastSenderName: r.last_sender_name,
        unreadCount: r.unread_count,
        muted: r.muted,
        memberCount: r.member_count,
        groupId: r.group_id,
        peerUserId: r.peer_user_id,
        avatarUrl:
          r.avatar_bucket === 'avatars' || r.avatar_bucket === 'group-images'
            ? publicStorageUrl(r.avatar_bucket, r.avatar_path)
            : null,
        groupColor: r.group_color,
      }));
    },

    async listMembers(conversationId) {
      const rows = await unwrap(() =>
        getClient().rpc('list_conversation_members', { p_conversation_id: conversationId }),
      );
      return (rows ?? []).map((r) => ({
        userId: r.user_id,
        username: r.username,
        displayName: r.display_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
        eventStatus: r.event_status,
      }));
    },

    async listMessages(conversationId, before) {
      const rows = await unwrap(() =>
        getClient().rpc('list_messages', {
          p_conversation_id: conversationId,
          p_before: before,
          p_limit: MESSAGES_PAGE_SIZE,
        }),
      );
      return (rows ?? []).map((r) => ({
        id: r.id,
        senderId: r.sender_id,
        senderName: r.sender_name,
        senderAvatarUrl: publicStorageUrl('avatars', r.sender_avatar_path),
        kind: r.kind,
        body: r.body,
        imagePath: r.image_path,
        createdAt: r.created_at,
        deleted: r.deleted_at !== null,
        replyTo: r.reply_to_id
          ? {
              id: r.reply_to_id,
              available: r.reply_kind !== null,
              senderName: r.reply_sender_name,
              kind: r.reply_kind,
              body: r.reply_body,
            }
          : null,
        reactions: Array.isArray(r.reactions) ? (r.reactions as unknown as MessageReaction[]) : [],
        poll: r.poll ? (r.poll as unknown as Poll) : null,
      }));
    },

    async sendText(conversationId, body, replyToId) {
      const text = body.trim();
      if (!text) throw new AppError('validation', { userMessage: 'Le message est vide.' });
      await unwrap(() =>
        getClient().rpc('send_message', {
          p_conversation_id: conversationId,
          p_body: text,
          p_reply_to: replyToId,
        }),
      );
    },

    async createPoll(conversationId, { question, options, allowMultiple }) {
      await unwrap(() =>
        getClient().rpc('create_poll', {
          p_conversation_id: conversationId,
          p_question: question.trim(),
          p_options: options,
          p_allow_multiple: allowMultiple,
        }),
      );
    },

    async votePoll(pollId, optionIds) {
      await unwrap(() =>
        getClient().rpc('vote_poll', { p_poll_id: pollId, p_option_ids: optionIds }),
      );
    },

    async closePoll(pollId) {
      await unwrap(() => getClient().rpc('close_poll', { p_poll_id: pollId }));
    },

    async toggleReaction(messageId, emoji) {
      await unwrap(() =>
        getClient().rpc('toggle_message_reaction', { p_message_id: messageId, p_emoji: emoji }),
      );
    },

    async sendImage(conversationId, userId, image, caption) {
      const path = `${conversationId}/${userId}/${Crypto.randomUUID()}.jpg`;
      await unwrap(() =>
        getClient()
          .storage.from(BUCKET)
          .upload(path, image.bytes, { contentType: image.contentType }),
      );
      try {
        await unwrap(() =>
          getClient().rpc('send_message', {
            p_conversation_id: conversationId,
            p_body: caption?.trim() || undefined,
            p_image_path: path,
          }),
        );
      } catch (error) {
        await getClient().storage.from(BUCKET).remove([path]);
        throw error;
      }
    },

    async deleteMessage(messageId) {
      const imagePath = await unwrap(() =>
        getClient().rpc('delete_message', { p_message_id: messageId }),
      );
      // Le message est déjà supprimé : un échec ici laisse seulement un fichier
      // orphelin, dont le chemin n'est plus lisible par personne.
      if (imagePath) await getClient().storage.from(BUCKET).remove([imagePath]);
    },

    async markRead(conversationId) {
      await unwrap(() =>
        getClient().rpc('mark_conversation_read', { p_conversation_id: conversationId }),
      );
    },

    async setMuted(conversationId, userId, muted) {
      await unwrap(() =>
        getClient()
          .from('conversation_members')
          .update({ muted })
          .eq('conversation_id', conversationId)
          .eq('user_id', userId),
      );
    },

    async findEventConversation(eventId) {
      const row = await unwrap(() =>
        getClient().from('conversations').select('id').eq('event_id', eventId).maybeSingle(),
      );
      return row?.id ?? null;
    },

    async openDirect(userId) {
      const id = await unwrap(() =>
        getClient().rpc('get_or_create_direct_conversation', { p_user_id: userId }),
      );
      return id as string;
    },

    async openGroup(groupId) {
      const id = await unwrap(() =>
        getClient().rpc('get_or_create_group_conversation', { p_group_id: groupId }),
      );
      return id as string;
    },

    async signImageUrls(paths) {
      if (paths.length === 0) return {};
      const rows = await unwrap(() =>
        getClient().storage.from(BUCKET).createSignedUrls(paths, 3600),
      );
      return Object.fromEntries(
        (rows ?? [])
          .filter((r): r is typeof r & { path: string; signedUrl: string } =>
            Boolean(r.path && r.signedUrl),
          )
          .map((r) => [r.path, r.signedUrl]),
      );
    },

    subscribe(onChange, conversationId) {
      const channel = getClient()
        .channel(`messages-${conversationId ?? 'all'}-${Date.now()}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'messages',
            ...(conversationId ? { filter: `conversation_id=eq.${conversationId}` } : {}),
          },
          (payload) => {
            const row = (payload.new ?? payload.old) as { conversation_id?: string };
            if (row?.conversation_id) onChange(row.conversation_id);
          },
        )
        .subscribe();
      return () => {
        void getClient().removeChannel(channel);
      };
    },
  };
}

export const chatRepository: ChatRepository = createChatRepository(getSupabase);
