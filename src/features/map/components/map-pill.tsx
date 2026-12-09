import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { useTheme, type ThemeColors } from '@/theme';

export interface MapPillProps {
  icon: IconName;
  iconColor?: keyof ThemeColors;
  label: string;
  onPress?: () => void;
  /** Affiche une croix pour masquer l'information. */
  onClose?: () => void;
}

/** Information compacte posée sur la carte, sans la masquer. */
export function MapPill({ icon, iconColor = 'primary', label, onPress, onClose }: MapPillProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          gap: theme.spacing.xs,
        },
      ]}>
      <Pressable
        accessibilityRole={onPress ? 'button' : 'text'}
        onPress={onPress}
        disabled={!onPress}
        style={styles.main}>
        <Icon name={icon} size={16} color={iconColor} />
        <AppText variant="label" numberOfLines={1} style={styles.label}>
          {label}
        </AppText>
        {onPress ? <Icon name="chevronRight" size={12} color="textMuted" /> : null}
      </Pressable>
      {onClose ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Masquer"
          hitSlop={10}
          onPress={onClose}>
          <Icon name="close" size={14} color="textMuted" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  main: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  label: { flexShrink: 1 },
});
