import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import { AppText, Avatar } from '@/components/ui';
import { useTheme } from '@/theme';

import { formatMessageTime } from '../services/chat-format';
import type { Message } from '../types';

export interface MessageBubbleProps {
  message: Message;
  mine: boolean;
  showSender: boolean;
  imageUrl?: string | null;
  onLongPress?: () => void;
}

/** Bulle de message (texte, photo) ou ligne d'information système. */
export function MessageBubble({
  message,
  mine,
  showSender,
  imageUrl,
  onLongPress,
}: MessageBubbleProps) {
  const theme = useTheme();

  if (message.kind === 'system') {
    return (
      <View
        style={{
          alignItems: 'center',
          marginVertical: theme.spacing.xs,
          paddingHorizontal: theme.spacing.xl,
        }}>
        <AppText variant="caption" color="textMuted" align="center">
          {message.body}
        </AppText>
      </View>
    );
  }

  const bubbleColor = mine ? theme.colors.primary : theme.colors.surface;
  const textColor = mine ? 'onPrimary' : 'text';

  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: mine ? 'flex-end' : 'flex-start',
        alignItems: 'flex-end',
        gap: theme.spacing.xs,
        marginTop: showSender ? theme.spacing.sm : 2,
      }}>
      {!mine ? (
        <View style={{ width: 28 }}>
          {showSender ? (
            <Avatar name={message.senderName ?? '?'} uri={message.senderAvatarUrl} size={28} />
          ) : null}
        </View>
      ) : null}
      <Pressable
        onLongPress={onLongPress}
        accessibilityHint={onLongPress ? 'Appui long pour supprimer' : undefined}
        style={{
          maxWidth: '78%',
          backgroundColor: bubbleColor,
          borderRadius: theme.radius.lg,
          borderWidth: mine ? 0 : 1,
          borderColor: theme.colors.border,
          padding: message.kind === 'image' ? 4 : theme.spacing.sm,
          paddingHorizontal: message.kind === 'image' ? 4 : theme.spacing.md,
          gap: 2,
        }}>
        {showSender && !mine ? (
          <AppText
            variant="caption"
            color="primary"
            style={{ paddingHorizontal: message.kind === 'image' ? 8 : 0 }}>
            {message.senderName ?? 'Utilisateur supprimé'}
          </AppText>
        ) : null}
        {message.deleted ? (
          <AppText color={textColor} style={{ fontStyle: 'italic', opacity: 0.7 }}>
            Message supprimé
          </AppText>
        ) : (
          <>
            {message.kind === 'image' ? (
              imageUrl ? (
                <Image
                  source={{ uri: imageUrl }}
                  style={{ width: 220, height: 220, borderRadius: theme.radius.md }}
                  contentFit="cover"
                  accessibilityLabel="Photo envoyée dans la conversation"
                />
              ) : (
                <View
                  style={{
                    width: 220,
                    height: 220,
                    borderRadius: theme.radius.md,
                    backgroundColor: theme.colors.surfaceMuted,
                  }}
                />
              )
            ) : null}
            {message.body ? (
              <AppText
                color={textColor}
                style={{ paddingHorizontal: message.kind === 'image' ? 8 : 0 }}>
                {message.body}
              </AppText>
            ) : null}
          </>
        )}
        <AppText
          variant="caption"
          color={textColor}
          style={{
            alignSelf: 'flex-end',
            opacity: 0.7,
            fontSize: 11,
            paddingHorizontal: message.kind === 'image' ? 8 : 0,
          }}>
          {formatMessageTime(message.createdAt)}
        </AppText>
      </Pressable>
    </View>
  );
}
