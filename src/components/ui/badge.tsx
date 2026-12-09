import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './app-text';

export interface BadgeProps {
  label: string;
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger';
}

/** Petite étiquette de statut (rôle, réponse, état…). */
export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const theme = useTheme();
  const color = tone === 'neutral' ? 'textMuted' : tone === 'primary' ? 'primary' : tone;
  return (
    <View
      style={{
        paddingHorizontal: theme.spacing.sm,
        paddingVertical: theme.spacing.xxs,
        borderRadius: theme.radius.full,
        borderWidth: 1,
        borderColor: theme.colors[color],
      }}>
      <AppText variant="caption" color={color}>
        {label}
      </AppText>
    </View>
  );
}
