import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';

import { useCurrentUserId } from '@/features/auth';
import { pickPhoto, preparePhoto } from '@/services/images';

import { chatRepository, MESSAGES_PAGE_SIZE } from '../repositories/chat-repository';
import { applyPollVote, mergeMessages, toggleReaction } from '../services/chat-format';
import type { Message } from '../types';

export const chatKeys = {
  all: ['chat'] as const,
  conversations: () => ['chat', 'conversations'] as const,
  messages: (id: string) => ['chat', id, 'messages'] as const,
  members: (id: string) => ['chat', id, 'members'] as const,
  images: (paths: string[]) => ['chat', 'images', ...paths] as const,
  eventConversation: (eventId: string) => ['chat', 'event', eventId] as const,
};

/** Conversations, mises à jour en temps réel à chaque nouveau message. */
export function useConversations() {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      chatRepository.subscribe(() =>
        queryClient.invalidateQueries({ queryKey: chatKeys.conversations() }),
      ),
    [queryClient],
  );
  return useQuery({
    queryKey: chatKeys.conversations(),
    queryFn: () => chatRepository.listConversations(),
  });
}

export function useTotalUnread(): number {
  const conversations = useConversations();
  return (conversations.data ?? []).reduce((sum, c) => sum + (c.muted ? 0 : c.unreadCount), 0);
}

/** Messages paginés (50 par page), du plus récent au plus ancien, en temps réel. */
export function useMessages(conversationId: string) {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      chatRepository.subscribe(() => {
        void queryClient.invalidateQueries({ queryKey: chatKeys.messages(conversationId) });
        void chatRepository
          .markRead(conversationId)
          .then(() => queryClient.invalidateQueries({ queryKey: chatKeys.conversations() }));
      }, conversationId),
    [conversationId, queryClient],
  );
  const query = useInfiniteQuery({
    queryKey: chatKeys.messages(conversationId),
    queryFn: ({ pageParam }) => chatRepository.listMessages(conversationId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.length === MESSAGES_PAGE_SIZE ? lastPage[lastPage.length - 1]?.createdAt : undefined,
  });
  const messages = useMemo(() => mergeMessages(query.data?.pages ?? []), [query.data]);
  return { ...query, messages };
}

export function useConversationMembers(conversationId: string) {
  return useQuery({
    queryKey: chatKeys.members(conversationId),
    queryFn: () => chatRepository.listMembers(conversationId),
  });
}

export function useEventConversation(eventId: string) {
  return useQuery({
    queryKey: chatKeys.eventConversation(eventId),
    queryFn: () => chatRepository.findEventConversation(eventId),
  });
}

/** Ouvre (ou crée) une discussion privée ou de groupe, puis y navigue. */
export function useOpenConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (target: { userId: string } | { groupId: string }) =>
      'userId' in target
        ? chatRepository.openDirect(target.userId)
        : chatRepository.openGroup(target.groupId),
    onSuccess: (conversationId) => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.conversations() });
      router.push({ pathname: '/messages/[conversationId]', params: { conversationId } });
    },
  });
}

export function useSignedImageUrls(paths: string[]) {
  return useQuery({
    queryKey: chatKeys.images(paths),
    queryFn: () => chatRepository.signImageUrls(paths),
    enabled: paths.length > 0,
    staleTime: 50 * 60_000,
  });
}

export function useMarkConversationRead(conversationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => chatRepository.markRead(conversationId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chatKeys.conversations() }),
  });
}

function useChatMutation<TVariables>(
  conversationId: string,
  fn: (v: TVariables) => Promise<unknown>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chatKeys.messages(conversationId) }),
  });
}

export const useSendMessage = (conversationId: string) =>
  useChatMutation(conversationId, ({ body, replyToId }: { body: string; replyToId?: string }) =>
    chatRepository.sendText(conversationId, body, replyToId),
  );

/**
 * Mutation avec mise à jour optimiste d'un message (annulée en cas d'erreur,
 * puis rechargement depuis le serveur).
 */
function useOptimisticMessageMutation<TVariables extends { messageId: string }>(
  conversationId: string,
  fn: (v: TVariables) => Promise<unknown>,
  update: (message: Message, v: TVariables) => Message,
) {
  const queryClient = useQueryClient();
  const key = chatKeys.messages(conversationId);
  return useMutation({
    mutationFn: fn,
    onMutate: async (variables: TVariables) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<InfiniteData<Message[]>>(key);
      queryClient.setQueryData<InfiniteData<Message[]>>(key, (data) =>
        data
          ? {
              ...data,
              pages: data.pages.map((page) =>
                page.map((m) => (m.id === variables.messageId ? update(m, variables) : m)),
              ),
            }
          : data,
      );
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

/** Réagir à un message (mise à jour optimiste). */
export const useToggleReaction = (conversationId: string) =>
  useOptimisticMessageMutation(
    conversationId,
    ({ messageId, emoji }: { messageId: string; emoji: string }) =>
      chatRepository.toggleReaction(messageId, emoji),
    (m, { emoji }) => ({ ...m, reactions: toggleReaction(m.reactions, emoji) }),
  );

/** Voter à un sondage (mise à jour optimiste). */
export const useVotePoll = (conversationId: string, voterName: string) =>
  useOptimisticMessageMutation(
    conversationId,
    ({ pollId, optionIds }: { messageId: string; pollId: string; optionIds: string[] }) =>
      chatRepository.votePoll(pollId, optionIds),
    (m, { optionIds }) =>
      m.poll ? { ...m, poll: applyPollVote(m.poll, optionIds, voterName) } : m,
  );

export const useClosePoll = (conversationId: string) =>
  useChatMutation(conversationId, (pollId: string) => chatRepository.closePoll(pollId));

export const useCreatePoll = (conversationId: string) =>
  useChatMutation(
    conversationId,
    (input: { question: string; options: string[]; allowMultiple: boolean }) =>
      chatRepository.createPoll(conversationId, input),
  );

export function useSendImage(conversationId: string) {
  const userId = useCurrentUserId();
  return useChatMutation(conversationId, async () => {
    const uri = await pickPhoto();
    if (!uri) return false;
    await chatRepository.sendImage(conversationId, userId, await preparePhoto(uri));
    return true;
  });
}

export const useDeleteMessage = (conversationId: string) =>
  useChatMutation(conversationId, (messageId: string) => chatRepository.deleteMessage(messageId));

export function useToggleMute(conversationId: string) {
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (muted: boolean) => chatRepository.setMuted(conversationId, userId, muted),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chatKeys.conversations() }),
  });
}
