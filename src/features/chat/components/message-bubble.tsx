import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import { AppText, Avatar } from '@/components/ui';
import { useTheme } from '@/theme';

import { formatMessageTime, quoteText } from '../services/chat-format';
import { PollCard } from './poll-card';
import type { Message, MessageQuote, MessageReaction } from '../types';

export interface MessageBubbleProps {
  message: Message;
  mine: boolean;
  showSender: boolean;
  imageUrl?: string | null;
  onLongPress?: () => void;
  /** Appui sur une réaction existante (ajoute ou retire la sienne). */
  onReact?: (emoji: string) => void;
  /** Appui sur une option de sondage. */
  onVote?: (optionId: string) => void;
}

/** Bulle de message (texte, photo) ou ligne d'information système. */
export function MessageBubble({
  message,
  mine,
  showSender,
  imageUrl,
  onLongPress,
  onReact,
  onVote,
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
      <View style={{ maxWidth: '78%', alignItems: mine ? 'flex-end' : 'flex-start' }}>
        <Pressable
          onLongPress={onLongPress}
          accessibilityHint={onLongPress ? 'Appui long pour réagir, répondre ou plus' : undefined}
          style={{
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
              {message.replyTo ? (
                <Quote quote={message.replyTo} mine={mine} inset={message.kind === 'image'} />
              ) : null}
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
              {message.poll ? (
                <PollCard poll={message.poll} mine={mine} onVote={onVote} />
              ) : message.body ? (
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
        {!message.deleted && message.reactions.length > 0 ? (
          <Reactions reactions={message.reactions} onReact={onReact} />
        ) : null}
      </View>
    </View>
  );
}

function Quote({ quote, mine, inset }: { quote: MessageQuote; mine: boolean; inset: boolean }) {
  const theme = useTheme();
  const color = mine ? 'onPrimary' : 'text';
  return (
    <View
      accessibilityLabel={`En réponse à ${quote.senderName ?? 'un message'} : ${quoteText(quote)}`}
      style={{
        borderLeftWidth: 3,
        borderLeftColor: mine ? theme.colors.onPrimary : theme.colors.primary,
        backgroundColor: mine ? 'rgba(255,255,255,0.15)' : theme.colors.surfaceMuted,
        borderRadius: theme.radius.sm,
        paddingHorizontal: theme.spacing.sm,
        paddingVertical: 4,
        marginBottom: 2,
        marginHorizontal: inset ? 4 : 0,
        marginTop: inset ? 4 : 0,
      }}>
      {quote.available && quote.senderName ? (
        <AppText variant="caption" color={color} style={{ fontWeight: '600' }}>
          {quote.senderName}
        </AppText>
      ) : null}
      <AppText
        variant="caption"
        color={color}
        numberOfLines={2}
        style={{ opacity: 0.85, fontStyle: quote.available ? 'normal' : 'italic' }}>
        {quoteText(quote)}
      </AppText>
    </View>
  );
}

function Reactions({
  reactions,
  onReact,
}: {
  reactions: readonly MessageReaction[];
  onReact?: (emoji: string) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: -6 }}>
      {reactions.map((r) => (
        <Pressable
          key={r.emoji}
          accessibilityRole="button"
          accessibilityLabel={`${r.emoji} ${r.count}${r.mine ? ', dont vous' : ''}`}
          accessibilityState={{ selected: r.mine }}
          disabled={!onReact}
          onPress={() => onReact?.(r.emoji)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 2,
            paddingHorizontal: 6,
            paddingVertical: 2,
            borderRadius: theme.radius.full,
            borderWidth: 1,
            borderColor: r.mine ? theme.colors.primary : theme.colors.border,
            backgroundColor: theme.colors.surface,
          }}>
          <AppText variant="caption">{r.emoji}</AppText>
          {r.count > 1 ? (
            <AppText variant="caption" color={r.mine ? 'primary' : 'textMuted'}>
              {r.count}
            </AppText>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}
