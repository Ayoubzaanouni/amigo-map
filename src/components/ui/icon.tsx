import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';

import { useTheme, type ThemeColors } from '@/theme';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

/**
 * Catalogue des icônes de l'application : un nom métier → SF Symbol (iOS)
 * et Material Symbol (Android). Ajouter ici toute nouvelle icône.
 */
export const ICONS = {
  map: { ios: 'map', android: 'map' },
  groups: { ios: 'person.3', android: 'groups' },
  events: { ios: 'calendar', android: 'calendar_month' },
  messages: { ios: 'bubble.left.and.bubble.right', android: 'forum' },
  profile: { ios: 'person.crop.circle', android: 'person' },
  location: { ios: 'mappin.and.ellipse', android: 'location_on' },
  search: { ios: 'magnifyingglass', android: 'search' },
  add: { ios: 'plus', android: 'add' },
  close: { ios: 'xmark', android: 'close' },
  check: { ios: 'checkmark', android: 'check' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  back: { ios: 'chevron.left', android: 'arrow_back' },
  edit: { ios: 'pencil', android: 'edit' },
  camera: { ios: 'camera', android: 'photo_camera' },
  delete: { ios: 'trash', android: 'delete' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout' },
  settings: { ios: 'gearshape', android: 'settings' },
  lock: { ios: 'lock', android: 'lock' },
  mail: { ios: 'envelope', android: 'mail' },
  eye: { ios: 'eye', android: 'visibility' },
  eyeOff: { ios: 'eye.slash', android: 'visibility_off' },
  error: { ios: 'exclamationmark.triangle', android: 'error' },
  offline: { ios: 'wifi.slash', android: 'wifi_off' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh' },
  info: { ios: 'info.circle', android: 'info' },
  theme: { ios: 'circle.lefthalf.filled', android: 'contrast' },
  celebration: { ios: 'party.popper', android: 'celebration' },
} as const satisfies Record<string, SymbolName>;

export type IconName = keyof typeof ICONS;

export interface IconProps {
  name: IconName;
  size?: number;
  color?: keyof ThemeColors;
  /** Libellé lu par les lecteurs d'écran ; sans libellé, l'icône est décorative. */
  accessibilityLabel?: string;
}

export function Icon({ name, size = 24, color = 'text', accessibilityLabel }: IconProps) {
  const theme = useTheme();
  return (
    <SymbolView
      name={ICONS[name]}
      size={size}
      tintColor={theme.colors[color]}
      accessible={Boolean(accessibilityLabel)}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? 'yes' : 'no-hide-descendants'}
      style={{ width: size, height: size }}
    />
  );
}
