import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { useTheme } from '@/theme';

/** Pastille emoji posée sur un avatar (marqueur de carte, listes). */
export function StatusBadge({ emoji, size = 20 }: { emoji: string; size?: number }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
      }}>
      <AppText style={{ fontSize: size * 0.6, lineHeight: size * 0.8 }}>{emoji}</AppText>
    </View>
  );
}
