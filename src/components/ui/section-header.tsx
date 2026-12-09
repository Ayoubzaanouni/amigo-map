import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './app-text';

/** Titre de section, avec action optionnelle à droite. */
export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: theme.spacing.sm,
      }}>
      <AppText variant="label" color="textMuted" accessibilityRole="header">
        {title.toUpperCase()}
      </AppText>
      {action}
    </View>
  );
}
