import { router, Stack } from 'expo-router';
import { Linking, Platform, View } from 'react-native';

import {
  AppText,
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { describeCheckIn, useCheckIns } from '@/features/check-ins';
import { directionsUrl, formatElapsed } from '@/features/locations';
import { useTheme } from '@/theme';

/** Check-ins reçus et envoyés pendant les 7 derniers jours. */
export default function CheckInsScreen() {
  const theme = useTheme();
  const checkIns = useCheckIns();

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Check-ins', headerShown: true }} />
      <View style={{ gap: theme.spacing.lg }}>
        <Button
          icon="checkIn"
          label="Envoyer un check-in"
          onPress={() => router.push('/check-in')}
        />
        {checkIns.isPending ? (
          <LoadingState />
        ) : checkIns.isError ? (
          <ErrorState
            message={toAppError(checkIns.error).userMessage}
            onRetry={() => checkIns.refetch()}
          />
        ) : (checkIns.data ?? []).length === 0 ? (
          <EmptyState
            icon="checkIn"
            title="Aucun check-in"
            description="Prévenez vos amis que vous êtes bien arrivé·e, en un geste. Les check-ins sont effacés après 7 jours."
          />
        ) : (
          (checkIns.data ?? []).map((c) => (
            <Card key={c.id} style={{ gap: theme.spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
                <Avatar name={c.displayName} uri={c.avatarUrl} size={40} />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyStrong">{describeCheckIn(c)}</AppText>
                  <AppText variant="caption" color="textMuted">
                    {formatElapsed(c.createdAt)}
                    {c.isMine && c.recipientNames
                      ? ` · envoyé à ${c.recipientNames.join(', ')}`
                      : ''}
                  </AppText>
                </View>
              </View>
              {c.placeLabel ? <AppText>📍 {c.placeLabel}</AppText> : null}
              {c.message ? <AppText color="textMuted">« {c.message} »</AppText> : null}
              {c.lat !== null && c.lng !== null ? (
                <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                  <Button
                    variant="secondary"
                    icon="map"
                    label="Voir sur la carte"
                    fullWidth={false}
                    onPress={() =>
                      router.push({
                        pathname: '/',
                        params: { focusLat: String(c.lat), focusLng: String(c.lng) },
                      })
                    }
                  />
                  {!c.isMine ? (
                    <Button
                      variant="ghost"
                      icon="pin"
                      label="Itinéraire"
                      fullWidth={false}
                      onPress={() => Linking.openURL(directionsUrl(c.lat!, c.lng!, Platform.OS))}
                    />
                  ) : null}
                </View>
              ) : null}
            </Card>
          ))
        )}
      </View>
    </Screen>
  );
}
