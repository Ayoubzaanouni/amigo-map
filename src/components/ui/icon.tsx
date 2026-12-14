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
  personAdd: { ios: 'person.badge.plus', android: 'person_add' },
  groupAdd: { ios: 'person.3.sequence', android: 'group_add' },
  star: { ios: 'star.fill', android: 'star' },
  shield: { ios: 'shield', android: 'shield' },
  more: { ios: 'ellipsis', android: 'more_horiz' },
  myLocation: { ios: 'location', android: 'my_location' },
  liveLocation: { ios: 'location.fill.viewfinder', android: 'share_location' },
  locationOff: { ios: 'location.slash', android: 'location_off' },
  schedule: { ios: 'clock', android: 'schedule' },
  timer: { ios: 'timer', android: 'timer' },
  stop: { ios: 'stop.circle', android: 'stop_circle' },
  send: { ios: 'paperplane.fill', android: 'send' },
  image: { ios: 'photo', android: 'image' },
  notifications: { ios: 'bell', android: 'notifications' },
  filter: { ios: 'line.3.horizontal.decrease.circle', android: 'filter_list' },
  pin: { ios: 'mappin', android: 'pin_drop' },
  public: { ios: 'globe', android: 'public' },
  layers: { ios: 'square.3.layers.3d', android: 'layers' },
  cancel: { ios: 'xmark.circle', android: 'cancel' },
  checkIn: { ios: 'checkmark.seal', android: 'where_to_vote' },
  sos: { ios: 'sos', android: 'sos' },
  place: { ios: 'house', android: 'home_pin' },
  phone: { ios: 'phone.fill', android: 'call' },
  poll: { ios: 'chart.bar', android: 'poll' },
  history: { ios: 'clock.arrow.circlepath', android: 'history' },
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
