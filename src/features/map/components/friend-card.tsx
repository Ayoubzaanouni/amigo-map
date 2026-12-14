import { Linking, Platform, View } from 'react-native';

import { AppText, Avatar, Badge, Button, Card } from '@/components/ui';
import {
  directionsUrl,
  formatElapsed,
  formatPlace,
  PRECISION_LABELS,
  type VisibleLocation,
} from '@/features/locations';
import { useTheme } from '@/theme';

export interface FriendCardProps {
  location: VisibleLocation;
  groupNames: string[];
  onClose: () => void;
  /** Info de partage temps réel éventuelle (phase 4). */
  liveInfo?: string | null;
  /** Batterie de l'ami pendant un partage en direct (« Batterie 54 % »). */
  battery?: { label: string; low: boolean } | null;
  /** « Demander des nouvelles » (absent pour soi-même). */
  onRequestCheckIn?: () => void;
  /** Ouvrir une discussion privée. */
  onMessage?: () => void;
  /** Voir le parcours partagé (si la personne l'autorise). */
  onShowTrail?: () => void;
  requestCheckInState?: { pending: boolean; done: boolean; error: string | null };
  /** Statut en cours (« 🍻 Dispo pour un verre · jusqu’à 23:59 »). */
  status?: string | null;
}

/** Fiche affichée quand on touche un ami sur la carte. */
export function FriendCard({
  location,
  groupNames,
  onClose,
  liveInfo,
  battery,
  onRequestCheckIn,
  requestCheckInState,
  onMessage,
  onShowTrail,
  status,
}: FriendCardProps) {
  const theme = useTheme();
  return (
    <Card style={{ gap: theme.spacing.sm }}>
      <View style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'center' }}>
        <Avatar name={location.displayName} uri={location.avatarUrl} size={56} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="heading">{location.isMe ? 'Vous' : location.displayName}</AppText>
          <AppText color="textMuted">@{location.username}</AppText>
        </View>
        <Button variant="ghost" icon="close" label="Fermer" fullWidth={false} onPress={onClose} />
      </View>
      {status ? (
        <View
          style={{
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.sm,
            borderRadius: theme.radius.md,
            backgroundColor: theme.colors.primaryMuted,
          }}>
          <AppText color="primary">{status}</AppText>
        </View>
      ) : null}
      <AppText variant="bodyStrong">{formatPlace(location)}</AppText>
      {location.addressLine ? <AppText>{location.addressLine}</AppText> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
        <Badge
          label={PRECISION_LABELS[location.precision]}
          tone={location.precision === 'precise' ? 'primary' : 'neutral'}
        />
        {battery ? <Badge label={battery.label} tone={battery.low ? 'danger' : 'neutral'} /> : null}
        {groupNames.map((name) => (
          <Badge key={name} label={name} />
        ))}
      </View>
      <AppText variant="caption" color="textMuted">
        {liveInfo ?? `Mis à jour ${formatElapsed(location.updatedAt)}`}
      </AppText>
      {location.precision === 'precise' && !location.isMe ? (
        <Button
          variant="secondary"
          icon="pin"
          label="Itinéraire"
          onPress={() => Linking.openURL(directionsUrl(location.lat, location.lng, Platform.OS))}
        />
      ) : null}
      {onShowTrail && !location.isMe ? (
        <Button variant="secondary" icon="history" label="Parcours" onPress={onShowTrail} />
      ) : null}
      {onMessage && !location.isMe ? (
        <Button variant="secondary" icon="messages" label="Message" onPress={onMessage} />
      ) : null}
      {onRequestCheckIn && !location.isMe ? (
        <Button
          variant="ghost"
          icon="checkIn"
          label={requestCheckInState?.done ? 'Demande envoyée' : 'Demander des nouvelles'}
          disabled={requestCheckInState?.done}
          loading={requestCheckInState?.pending}
          onPress={onRequestCheckIn}
        />
      ) : null}
      {requestCheckInState?.error ? (
        <AppText variant="caption" color="danger">
          {requestCheckInState.error}
        </AppText>
      ) : null}
    </Card>
  );
}
