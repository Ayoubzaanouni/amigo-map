import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { minTouchTarget, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

export interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  helper?: string;
  /** Affiche un bouton pour révéler le contenu (mots de passe). */
  revealable?: boolean;
  ref?: ComponentProps<typeof TextInput>['ref'];
}

/** Champ de saisie avec libellé, aide et message d'erreur accessibles. */
export function TextField({
  label,
  error,
  helper,
  revealable = false,
  secureTextEntry,
  style,
  ref,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const borderColor = error
    ? theme.colors.danger
    : focused
      ? theme.colors.primary
      : theme.colors.border;

  return (
    <View style={{ gap: theme.spacing.xs }}>
      <AppText variant="label" color="textMuted">
        {label}
      </AppText>
      <View
        style={[
          styles.inputRow,
          {
            borderColor,
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radius.md,
            paddingHorizontal: theme.spacing.md,
          },
        ]}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error ?? helper}
          placeholderTextColor={theme.colors.textMuted}
          secureTextEntry={revealable ? !revealed : secureTextEntry}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, theme.typography.body, { color: theme.colors.text }, style]}
          {...rest}
        />
        {revealable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            hitSlop={8}
            onPress={() => setRevealed((v) => !v)}>
            <Icon name={revealed ? 'eyeOff' : 'eye'} size={20} color="textMuted" />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : helper ? (
        <AppText variant="caption" color="textMuted">
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    minHeight: minTouchTarget + 4,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
  },
});
