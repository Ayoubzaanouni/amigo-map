import { router } from 'expo-router';
import { View } from 'react-native';

import {
  AppText,
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  ListItem,
  LoadingState,
  Screen,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { conversationPreview, useConversations } from '@/features/chat';
import { formatEventWhen } from '@/features/events';
import { formatElapsed } from '@/features/locations';
import { useTheme } from '@/theme';

export default function MessagesScreen() {
  const theme = useTheme();
  const conversations = useConversations();

  return (
    <Screen title="Messages">
      <View style={{ marginBottom: theme.spacing.md }}>
        <Button
          icon="add"
          label="Nouvelle conversation"
          onPress={() => router.push('/messages/new')}
        />
      </View>
      {conversations.isPending ? (
        <LoadingState />
      ) : conversations.isError ? (
        <ErrorState
          message={toAppError(conversations.error).userMessage}
          onRetry={() => conversations.refetch()}
        />
      ) : conversations.data.length === 0 ? (
        <EmptyState
          icon="messages"
          title="Aucune conversation"
          description="Écrivez à un ami, discutez avec un groupe, ou proposez une sortie : elle aura automatiquement sa conversation."
          actionLabel="Écrire à un ami"
          onAction={() => router.push('/messages/new')}
        />
      ) : (
        <Card>
          {conversations.data.map((c) => (
            <ListItem
              key={c.id}
              title={c.title}
              subtitle={`${c.eventStartsAt ? `${c.eventCancelled ? 'Annulée · ' : ''}${formatEventWhen(c.eventStartsAt)} — ` : ''}${conversationPreview(c)}`}
              leading={
                c.type !== 'event' ? (
                  <Avatar name={c.title} uri={c.avatarUrl} size={44} />
                ) : (
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: theme.colors.primaryMuted,
                    }}>
                    <Icon name="celebration" color="primary" />
                  </View>
                )
              }
              trailing={
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  {c.lastMessageAt ? (
                    <AppText variant="caption" color="textMuted">
                      {formatElapsed(c.lastMessageAt)}
                    </AppText>
                  ) : null}
                  {c.unreadCount > 0 ? (
                    <View
                      style={{
                        minWidth: 22,
                        height: 22,
                        borderRadius: 11,
                        paddingHorizontal: 6,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: c.muted ? theme.colors.textMuted : theme.colors.primary,
                      }}>
                      <AppText variant="caption" color="onPrimary">
                        {c.unreadCount}
                      </AppText>
                    </View>
                  ) : c.muted ? (
                    <Icon
                      name="notifications"
                      size={14}
                      color="textMuted"
                      accessibilityLabel="En sourdine"
                    />
                  ) : null}
                </View>
              }
              onPress={() =>
                router.push({
                  pathname: '/messages/[conversationId]',
                  params: { conversationId: c.id },
                })
              }
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}
