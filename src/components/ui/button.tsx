import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import { minTouchTarget, useTheme, type Theme } from '@/theme';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  fullWidth?: boolean;
}

function variantColors(theme: Theme, variant: ButtonVariant, pressed: boolean) {
  const { colors } = theme;
  switch (variant) {
    case 'primary':
      return {
        background: pressed ? colors.primaryPressed : colors.primary,
        text: 'onPrimary',
        border: 'transparent',
      } as const;
    case 'secondary':
      return {
        background: pressed ? colors.surfaceMuted : colors.surface,
        text: 'text',
        border: colors.border,
      } as const;
    case 'danger':
      return {
        background: pressed ? colors.surfaceMuted : colors.surface,
        text: 'danger',
        border: colors.danger,
      } as const;
    case 'ghost':
      return {
        background: pressed ? colors.surfaceMuted : 'transparent',
        text: 'primary',
        border: 'transparent',
      } as const;
  }
}

/** Bouton du design system. Désactivé automatiquement pendant le chargement. */
export function Button({
  label,
  variant = 'primary',
  icon,
  loading = false,
  fullWidth = true,
  disabled,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => {
        const c = variantColors(theme, variant, pressed);
        return [
          styles.base,
          {
            backgroundColor: c.background,
            borderColor: c.border,
            borderRadius: theme.radius.md,
            paddingHorizontal: theme.spacing.lg,
            opacity: isDisabled ? 0.55 : 1,
            alignSelf: fullWidth ? 'stretch' : 'flex-start',
          },
        ];
      }}
      {...rest}>
      {({ pressed }) => {
        const c = variantColors(theme, variant, pressed);
        return (
          <View style={[styles.content, { gap: theme.spacing.sm }]}>
            {loading ? (
              <ActivityIndicator color={theme.colors[c.text]} testID="button-loading" />
            ) : icon ? (
              <Icon name={icon} size={18} color={c.text} />
            ) : null}
            <AppText variant="bodyStrong" color={c.text}>
              {label}
            </AppText>
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTouchTarget + 4,
    borderWidth: 1,
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
