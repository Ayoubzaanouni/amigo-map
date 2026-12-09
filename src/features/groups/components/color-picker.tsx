import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui';
import { useTheme } from '@/theme';

import { GROUP_COLORS } from '../constants';

export interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
}

/** Choix de la couleur d'un groupe (utilisée sur la carte et dans les listes). */
export function ColorPicker({ value, onChange }: ColorPickerProps) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Couleur du groupe"
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
      {GROUP_COLORS.map((color) => {
        const selected = color.toLowerCase() === value.toLowerCase();
        return (
          <Pressable
            key={color}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={`Couleur ${color}`}
            onPress={() => onChange(color)}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: color,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: selected ? 3 : 0,
              borderColor: theme.colors.text,
            }}>
            {selected ? <Icon name="check" size={18} color="onPrimary" /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
