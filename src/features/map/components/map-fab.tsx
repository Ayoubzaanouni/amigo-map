import { Pressable } from 'react-native';

import { Icon, type IconName } from '@/components/ui';
import { useTheme } from '@/theme';

/** Bouton rond flottant sur la carte. */
export function MapFab({
  icon,
  label,
  active,
  danger,
  primary,
  onPress,
}: {
  icon: IconName;
  label: string;
  active?: boolean;
  /** Bouton d'alerte (rouge). */
  danger?: boolean;
  /** Bouton principal : plus grand, couleur de la marque. */
  primary?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: primary ? 60 : 48,
        height: primary ? 60 : 48,
        borderRadius: 30,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: danger
          ? theme.colors.danger
          : primary
            ? theme.colors.primary
            : active
              ? theme.colors.success
              : theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        opacity: pressed ? 0.8 : 1,
        shadowColor: '#000',
        shadowOpacity: 0.15,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
        elevation: 4,
      })}>
      <Icon
        name={icon}
        size={primary ? 28 : 22}
        color={active || danger || primary ? 'onPrimary' : 'primary'}
      />
    </Pressable>
  );
}
