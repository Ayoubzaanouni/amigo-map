import { View } from 'react-native';

import { AppText, Avatar } from '@/components/ui';
import { StatusBadge } from '@/features/status';
import { useTheme } from '@/theme';

export interface FriendMarkerProps {
  name: string;
  avatarUrl: string | null;
  /** Couleurs des groupes communs : un anneau par groupe (multi-groupes). */
  colors: readonly string[];
  precise: boolean;
  selected: boolean;
  live?: boolean;
  /** Position en direct approximative (bulle). */
  approximate?: boolean;
  /** Emoji du statut en cours (« 🍻 »). */
  statusEmoji?: string | null;
}

/**
 * Marqueur d'un ami : photo entourée d'un anneau par groupe commun.
 * Ville seulement → anneau pointillé ; adresse précise → anneau plein.
 */
export function FriendMarker({
  name,
  avatarUrl,
  colors,
  precise,
  selected,
  live,
  approximate,
  statusEmoji,
}: FriendMarkerProps) {
  const theme = useTheme();
  const size = selected ? 48 : 40;
  let content = <Avatar name={name} uri={avatarUrl} size={size} />;
  // Anneaux concentriques : du groupe le plus intérieur au plus extérieur.
  colors.slice(0, 3).forEach((color, index) => {
    content = (
      <View
        style={{
          padding: 2,
          borderRadius: 999,
          borderWidth: 3,
          borderColor: color,
          borderStyle: precise || index > 0 ? 'solid' : 'dashed',
          backgroundColor: theme.colors.surface,
        }}>
        {content}
      </View>
    );
  });
  return (
    <View style={{ alignItems: 'center' }}>
      {content}
      {colors.length > 1 ? (
        <View
          style={{
            position: 'absolute',
            right: -4,
            top: -4,
            minWidth: 18,
            paddingHorizontal: 4,
            borderRadius: 9,
            backgroundColor: theme.colors.text,
          }}>
          <AppText
            variant="caption"
            style={{ color: theme.colors.background, textAlign: 'center' }}>
            {colors.length}
          </AppText>
        </View>
      ) : null}
      {statusEmoji ? (
        <View style={{ position: 'absolute', left: -6, top: -6 }}>
          <StatusBadge emoji={statusEmoji} size={22} />
        </View>
      ) : null}
      {live ? (
        <View
          style={{
            marginTop: 2,
            paddingHorizontal: 6,
            borderRadius: 8,
            backgroundColor: approximate ? theme.colors.primary : theme.colors.success,
          }}>
          <AppText variant="caption" style={{ color: '#FFFFFF' }}>
            {approximate ? '🫧 ZONE' : 'EN DIRECT'}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}
