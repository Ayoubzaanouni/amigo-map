import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { useTheme } from '@/theme';

export interface ComposerProps {
  sending: boolean;
  onSend: (text: string) => void;
  onPickImage: () => void;
  onCreatePoll?: () => void;
  disabled?: boolean;
  /** Message auquel on répond (bandeau au-dessus de la saisie). */
  replyTo?: { senderName: string; text: string } | null;
  onCancelReply?: () => void;
}

/** Zone de saisie : photo, texte multiligne, envoi. */
export function Composer({
  sending,
  onSend,
  onPickImage,
  onCreatePoll,
  disabled,
  replyTo,
  onCancelReply,
}: ComposerProps) {
  const theme = useTheme();
  const [text, setText] = useState('');
  const canSend = text.trim().length > 0 && !sending && !disabled;

  return (
    <View
      style={{
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
      }}>
      {replyTo ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.sm,
            paddingHorizontal: theme.spacing.md,
            paddingTop: theme.spacing.sm,
          }}>
          <View
            style={{
              flex: 1,
              borderLeftWidth: 3,
              borderLeftColor: theme.colors.primary,
              paddingLeft: theme.spacing.sm,
            }}>
            <AppText variant="caption" color="primary">
              Répondre à {replyTo.senderName}
            </AppText>
            <AppText variant="caption" color="textMuted" numberOfLines={1}>
              {replyTo.text}
            </AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Annuler la réponse"
            onPress={onCancelReply}
            style={{ padding: theme.spacing.xs }}>
            <Icon name="close" size={18} color="textMuted" />
          </Pressable>
        </View>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: theme.spacing.sm,
          padding: theme.spacing.sm,
        }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Envoyer une photo"
          disabled={disabled}
          onPress={onPickImage}
          style={{ paddingVertical: theme.spacing.sm, paddingLeft: theme.spacing.xs }}>
          <Icon name="image" color="primary" />
        </Pressable>
        {onCreatePoll ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Créer un sondage"
            disabled={disabled}
            onPress={onCreatePoll}
            style={{ paddingVertical: theme.spacing.sm }}>
            <Icon name="poll" color="primary" />
          </Pressable>
        ) : null}
        <TextInput
          accessibilityLabel="Votre message"
          placeholder="Votre message"
          placeholderTextColor={theme.colors.textMuted}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={4000}
          editable={!disabled}
          style={[
            theme.typography.body,
            {
              flex: 1,
              maxHeight: 120,
              color: theme.colors.text,
              backgroundColor: theme.colors.background,
              borderRadius: theme.radius.lg,
              paddingHorizontal: theme.spacing.md,
              paddingVertical: theme.spacing.sm,
            },
          ]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Envoyer"
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          onPress={() => {
            onSend(text);
            setText('');
          }}
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: canSend ? theme.colors.primary : theme.colors.surfaceMuted,
          }}>
          <Icon name="send" size={18} color={canSend ? 'onPrimary' : 'textMuted'} />
        </Pressable>
      </View>
    </View>
  );
}
