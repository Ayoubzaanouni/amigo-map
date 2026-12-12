import * as Clipboard from 'expo-clipboard';
import { Link, router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ActionSheet,
  AppText,
  Button,
  ErrorState,
  InlineMessage,
  LoadingState,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { getActionErrorMessage, useCurrentUserId } from '@/features/auth';
import {
  buildChatItems,
  Composer,
  MessageBubble,
  nextPollSelection,
  quoteText,
  REACTION_EMOJIS,
  useClosePoll,
  useConversations,
  useDeleteMessage,
  useMarkConversationRead,
  useMessages,
  useSendImage,
  useSendMessage,
  useSignedImageUrls,
  useToggleReaction,
  useVotePoll,
  type Message,
} from '@/features/chat';
import { ReportSheet, useModerationActions, type ModerationTarget } from '@/features/moderation';
import { useMyProfile } from '@/features/profile';
import { useTheme } from '@/theme';

export default function ConversationScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const me = useCurrentUserId();
  const conversations = useConversations();
  const conversation = conversations.data?.find((c) => c.id === conversationId);
  const messages = useMessages(conversationId);
  const send = useSendMessage(conversationId);
  const sendImage = useSendImage(conversationId);
  const deleteMessage = useDeleteMessage(conversationId);
  const markRead = useMarkConversationRead(conversationId);
  const react = useToggleReaction(conversationId);
  const profile = useMyProfile();
  const vote = useVotePoll(conversationId, profile.data?.displayName ?? 'Vous');
  const closePoll = useClosePoll(conversationId);
  const [selected, setSelected] = useState<Message | null>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [reportTarget, setReportTarget] = useState<ModerationTarget | null>(null);
  const moderation = useModerationActions(setReportTarget);
  const error = [send, sendImage, deleteMessage, react, vote, closePoll]
    .map((m) => getActionErrorMessage(m.error))
    .find(Boolean);

  const { mutate: markAsRead } = markRead;
  const newestId = messages.messages[0]?.id;
  // Ouvrir la conversation (ou recevoir un message) la marque comme lue.
  useEffect(() => {
    if (newestId) markAsRead();
  }, [newestId, markAsRead]);

  const items = useMemo(() => buildChatItems(messages.messages), [messages.messages]);
  const imagePaths = useMemo(
    () => messages.messages.map((m) => m.imagePath).filter((p): p is string => Boolean(p)),
    [messages.messages],
  );
  const imageUrls = useSignedImageUrls(imagePaths);

  if (messages.isPending) return <LoadingState />;
  if (messages.isError) {
    return (
      <ErrorState
        message={toAppError(messages.error).userMessage}
        onRetry={() => messages.refetch()}
      />
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <Stack.Screen
        options={{
          title: conversation?.title ?? 'Conversation',
          headerRight: () => (
            <Link
              href={{ pathname: '/messages/[conversationId]/info', params: { conversationId } }}
              asChild>
              <Button variant="ghost" icon="info" label="Infos" fullWidth={false} />
            </Link>
          ),
        }}
      />
      {error ? (
        <View style={{ padding: theme.spacing.sm }}>
          <InlineMessage tone="error" message={error} />
        </View>
      ) : null}
      <FlatList
        inverted
        data={items}
        keyExtractor={(item) => item.key}
        contentContainerStyle={{ padding: theme.spacing.md }}
        onEndReached={() =>
          messages.hasNextPage && !messages.isFetchingNextPage && messages.fetchNextPage()
        }
        onEndReachedThreshold={0.3}
        ListFooterComponent={
          messages.isFetchingNextPage ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : undefined
        }
        renderItem={({ item }) =>
          item.type === 'day' ? (
            <View style={{ alignItems: 'center', marginVertical: theme.spacing.sm }}>
              <InlineDay label={item.label} />
            </View>
          ) : (
            <MessageBubble
              message={item.message}
              mine={item.message.senderId === me}
              showSender={item.showSender}
              imageUrl={item.message.imagePath ? imageUrls.data?.[item.message.imagePath] : null}
              onLongPress={
                !item.message.deleted && item.message.kind !== 'system'
                  ? () => setSelected(item.message)
                  : undefined
              }
              onReact={(emoji) => react.mutate({ messageId: item.message.id, emoji })}
              onVote={(optionId) => {
                const poll = item.message.poll;
                if (!poll) return;
                vote.mutate({
                  messageId: item.message.id,
                  pollId: poll.id,
                  optionIds: nextPollSelection(poll, optionId),
                });
              }}
            />
          )
        }
      />
      <View style={{ paddingBottom: insets.bottom }}>
        <Composer
          sending={send.isPending || sendImage.isPending}
          disabled={conversation?.eventCancelled}
          onSend={(text) => {
            send.mutate({ body: text, replyToId: replyTo?.id });
            setReplyTo(null);
          }}
          onPickImage={() => sendImage.mutate(undefined)}
          onCreatePoll={() =>
            router.push({ pathname: '/messages/[conversationId]/poll', params: { conversationId } })
          }
          replyTo={
            replyTo
              ? {
                  senderName: replyTo.senderId === me ? 'vous' : (replyTo.senderName ?? '…'),
                  text: quoteText({ available: true, kind: replyTo.kind, body: replyTo.body }),
                }
              : null
          }
          onCancelReply={() => setReplyTo(null)}
        />
      </View>
      <ActionSheet
        visible={selected !== null}
        onClose={() => setSelected(null)}
        header={
          selected ? (
            <ReactionPicker
              current={selected.reactions.find((r) => r.mine)?.emoji}
              onPick={(emoji) => {
                react.mutate({ messageId: selected.id, emoji });
                setSelected(null);
              }}
            />
          ) : null
        }
        actions={
          !selected
            ? []
            : [
                ...(conversation?.eventCancelled
                  ? []
                  : [{ label: 'Répondre', onPress: () => setReplyTo(selected) }]),
                ...(selected.body
                  ? [
                      {
                        label: 'Copier le texte',
                        onPress: () => void Clipboard.setStringAsync(selected.body ?? ''),
                      },
                    ]
                  : []),
                ...(selected.poll?.mine && !selected.poll.closed
                  ? [
                      {
                        label: 'Clore le sondage',
                        onPress: () => closePoll.mutate(selected.poll!.id),
                      },
                    ]
                  : []),
                ...(selected.senderId === me
                  ? [
                      {
                        label: 'Supprimer le message',
                        destructive: true,
                        onPress: () => deleteMessage.mutate(selected.id),
                      },
                    ]
                  : selected.senderId
                    ? moderation.actionsFor({
                        userId: selected.senderId,
                        displayName: selected.senderName ?? 'cette personne',
                        messageId: selected.id,
                      })
                    : []),
              ]
        }
      />
      <ReportSheet target={reportTarget} onClose={() => setReportTarget(null)} />
    </KeyboardAvoidingView>
  );
}

function ReactionPicker({
  current,
  onPick,
}: {
  current: string | undefined;
  onPick: (emoji: string) => void;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-around',
        paddingBottom: theme.spacing.sm,
      }}>
      {REACTION_EMOJIS.map((emoji) => (
        <Pressable
          key={emoji}
          accessibilityRole="button"
          accessibilityLabel={current === emoji ? `Retirer ${emoji}` : `Réagir avec ${emoji}`}
          accessibilityState={{ selected: current === emoji }}
          onPress={() => onPick(emoji)}
          style={({ pressed }) => ({
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor:
              current === emoji
                ? theme.colors.surfaceMuted
                : pressed
                  ? theme.colors.border
                  : 'transparent',
          })}>
          <AppText style={{ fontSize: 26, lineHeight: 32 }}>{emoji}</AppText>
        </Pressable>
      ))}
    </View>
  );
}

function InlineDay({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <View
      style={{
        paddingHorizontal: theme.spacing.md,
        paddingVertical: 2,
        borderRadius: theme.radius.full,
        backgroundColor: theme.colors.surfaceMuted,
      }}>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
    </View>
  );
}
