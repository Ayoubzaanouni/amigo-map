import { View } from 'react-native';

import { Icon } from '@/components/ui';
import { useTheme } from '@/theme';

/** Case à cocher ronde (sélection multiple). */
export function CheckCircle({ checked }: { checked: boolean }) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={{
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: checked ? theme.colors.primary : theme.colors.border,
        backgroundColor: checked ? theme.colors.primary : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {checked ? <Icon name="check" size={14} color="onPrimary" /> : null}
    </View>
  );
}
