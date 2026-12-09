import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

export interface InlineMessageProps {
  tone: 'error' | 'success' | 'info';
  message: string;
}

/** Message contextuel affiché dans un formulaire (erreur serveur, confirmation…). */
export function InlineMessage({ tone, message }: InlineMessageProps) {
  const theme = useTheme();
  const color = tone === 'error' ? 'danger' : tone === 'success' ? 'success' : 'primary';
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        gap: theme.spacing.sm,
        alignItems: 'flex-start',
        padding: theme.spacing.md,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.surfaceMuted,
        borderLeftWidth: 3,
        borderLeftColor: theme.colors[color],
      }}>
      <Icon
        name={tone === 'error' ? 'error' : tone === 'success' ? 'check' : 'info'}
        size={18}
        color={color}
      />
      <AppText variant="label" style={{ flex: 1 }}>
        {message}
      </AppText>
    </View>
  );
}
