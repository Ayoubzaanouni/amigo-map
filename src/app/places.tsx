import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import {
  AppText,
  Avatar,
  Button,
  Card,
  EmptyState,
  InlineMessage,
  ListItem,
  LoadingState,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { requestBackgroundPermission } from '@/features/live-location';
import {
  MAX_PLACES,
  useMutePlaceAlert,
  useMyPlaces,
  usePlaceAlertsForMe,
} from '@/features/saved-places';
import { usePreferencesStore } from '@/store/preferences-store';
import { useTheme } from '@/theme';

/** Lieux enregistrés (alertes d'arrivée / de départ) et lieux des amis qui me préviennent. */
export default function PlacesScreen() {
  const theme = useTheme();
  const places = useMyPlaces();
  const forMe = usePlaceAlertsForMe();
  const mute = useMutePlaceAlert();
  const enabled = usePreferencesStore((s) => s.placeAlertsEnabled);
  const setEnabled = usePreferencesStore((s) => s.setPlaceAlertsEnabled);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const toggle = async (value: boolean) => {
    if (!value) {
      setEnabled(false);
      return;
    }
    const granted = await requestBackgroundPermission();
    setPermissionDenied(!granted);
    setEnabled(granted);
  };

  if (places.isPending || forMe.isPending) return <LoadingState />;
  const mine = places.data ?? [];

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Mes lieux', headerShown: true }} />
      <View style={{ gap: theme.spacing.lg }}>
        <AppText color="textMuted">
          Prévenez automatiquement les amis de votre choix quand vous arrivez ou partez d’un lieu
          (maison, travail…). Ils ne reçoivent que le nom du lieu, jamais ses coordonnées.
        </AppText>

        <Card>
          <ListItem
            title="Alertes de lieux sur ce téléphone"
            subtitle="Nécessite la localisation « Toujours autoriser ». Le téléphone détecte lui-même les arrivées et départs."
            trailing={
              <Switch
                accessibilityLabel="Alertes de lieux sur ce téléphone"
                value={enabled}
                onValueChange={(v) => void toggle(v)}
                trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
              />
            }
          />
        </Card>
        {permissionDenied ? (
          <InlineMessage
            tone="error"
            message="Autorisation « Toujours » refusée : ouvrez les réglages du téléphone (Localisation → Amigo → Toujours) pour activer les alertes."
          />
        ) : null}

        <SectionHeader title={`Mes lieux (${mine.length}/${MAX_PLACES})`} />
        {mine.length === 0 ? (
          <EmptyState
            icon="place"
            title="Aucun lieu"
            description="Ajoutez votre maison ou votre travail."
          />
        ) : (
          <Card>
            {mine.map((p) => (
              <ListItem
                key={p.id}
                title={`${p.emoji} ${p.name}`}
                subtitle={
                  p.recipientNames.length > 0
                    ? `Prévient ${p.recipientNames.join(', ')} · ${p.radiusM} m`
                    : `Personne n’est prévenu · ${p.radiusM} m`
                }
                onPress={() => router.push({ pathname: '/place-edit', params: { id: p.id } })}
              />
            ))}
          </Card>
        )}
        {mine.length < MAX_PLACES ? (
          <Button icon="add" label="Ajouter un lieu" onPress={() => router.push('/place-edit')} />
        ) : null}

        {(forMe.data ?? []).length > 0 ? (
          <>
            <SectionHeader title="Ils vous préviennent" />
            {getActionErrorMessage(mute.error) ? (
              <InlineMessage tone="error" message={getActionErrorMessage(mute.error)!} />
            ) : null}
            <Card>
              {(forMe.data ?? []).map((a) => (
                <ListItem
                  key={a.placeId}
                  title={`${a.ownerName} · ${a.emoji} ${a.placeName}`}
                  subtitle="Arrivées et départs"
                  leading={<Avatar name={a.ownerName} uri={a.avatarUrl} size={36} />}
                  trailing={
                    <Button
                      variant="ghost"
                      label="Ne plus recevoir"
                      fullWidth={false}
                      onPress={() => mute.mutate(a.placeId)}
                    />
                  }
                />
              ))}
            </Card>
          </>
        ) : null}
      </View>
    </Screen>
  );
}
