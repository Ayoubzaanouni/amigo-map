import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Icon } from '@/components/ui';
import { useTheme } from '@/theme';

export interface ComposerProps {
  sending: boolean;
  onSend: (text: string) => void;
  onPickImage: () => void;
  disabled?: boolean;
}

/** Zone de saisie : photo, texte multiligne, envoi. */
export function Composer({ sending, onSend, onPickImage, disabled }: ComposerProps) {
  const theme = useTheme();
  const [text, setText] = useState('');
  const canSend = text.trim().length > 0 && !sending && !disabled;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: theme.spacing.sm,
        padding: theme.spacing.sm,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
      }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Envoyer une photo"
        disabled={disabled}
        onPress={onPickImage}
        style={{ padding: theme.spacing.sm }}>
        <Icon name="image" color="primary" />
      </Pressable>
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
  );
}
