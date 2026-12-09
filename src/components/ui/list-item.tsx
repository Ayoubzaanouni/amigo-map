import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { minTouchTarget, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

export interface ListItemProps {
  title: string;
  subtitle?: string | null;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  /** Affiche un chevron (navigation vers un écran). */
  chevron?: boolean;
  accessibilityHint?: string;
}

/** Ligne de liste standard : visuel, titre, sous-titre, accessoire. */
export function ListItem({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  chevron,
  accessibilityHint,
}: ListItemProps) {
  const theme = useTheme();
  const content = (
    <View style={[styles.row, { gap: theme.spacing.md, paddingVertical: theme.spacing.sm }]}>
      {leading}
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color="textMuted" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
      {chevron ? <Icon name="chevronRight" size={16} color="textMuted" /> : null}
    </View>
  );
  if (!onPress) {
    return content;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTouchTarget },
  text: { flex: 1, gap: 2 },
});
