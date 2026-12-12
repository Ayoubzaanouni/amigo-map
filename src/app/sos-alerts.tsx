import { router, Stack } from 'expo-router';
import { Linking, Platform, View } from 'react-native';

import { AppText, Avatar, Button, Card, EmptyState, LoadingState, Screen } from '@/components/ui';
import { directionsUrl, formatElapsed } from '@/features/locations';
import { EMERGENCY_NUMBER, useSosAlerts } from '@/features/safety';
import { useTheme } from '@/theme';

/** Alertes SOS reçues de ses proches (actives, ou terminées depuis moins de 24 h). */
export default function SosAlertsScreen() {
  const theme = useTheme();
  const alerts = useSosAlerts();
  const received = (alerts.data ?? []).filter((a) => !a.isMine);

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Alertes SOS', headerShown: true }} />
      {alerts.isPending ? (
        <LoadingState />
      ) : received.length === 0 ? (
        <EmptyState icon="shield" title="Aucune alerte" description="Vos proches vont bien." />
      ) : (
        <View style={{ gap: theme.spacing.md }}>
          {received.map((a) => (
            <Card
              key={a.id}
              style={{
                gap: theme.spacing.sm,
                borderWidth: a.resolvedAt ? 1 : 2,
                borderColor: a.resolvedAt ? theme.colors.border : theme.colors.danger,
              }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
                <Avatar name={a.displayName} uri={a.avatarUrl} size={48} />
                <View style={{ flex: 1 }}>
                  <AppText variant="heading" color={a.resolvedAt ? 'text' : 'danger'}>
                    {a.resolvedAt
                      ? `✅ ${a.displayName} va bien`
                      : `🆘 ${a.displayName} a besoin d’aide`}
                  </AppText>
                  <AppText variant="caption" color="textMuted">
                    Alerte {formatElapsed(a.createdAt)}
                    {a.resolvedAt ? ` · terminée ${formatElapsed(a.resolvedAt)}` : ''}
                  </AppText>
                </View>
              </View>
              {a.message ? <AppText>« {a.message} »</AppText> : null}
              {!a.resolvedAt ? (
                <>
                  {a.lat !== null && a.lng !== null ? (
                    <>
                      <Button
                        icon="map"
                        label="Voir sur la carte"
                        onPress={() =>
                          router.push({
                            pathname: '/',
                            params: { focusLat: String(a.lat), focusLng: String(a.lng) },
                          })
                        }
                      />
                      <Button
                        variant="secondary"
                        icon="pin"
                        label="Itinéraire"
                        onPress={() => Linking.openURL(directionsUrl(a.lat!, a.lng!, Platform.OS))}
                      />
                    </>
                  ) : (
                    <AppText color="textMuted">
                      Position indisponible au moment de l’alerte.
                    </AppText>
                  )}
                  <Button
                    variant="danger"
                    icon="phone"
                    label={`Appeler le ${EMERGENCY_NUMBER}`}
                    onPress={() => void Linking.openURL(`tel:${EMERGENCY_NUMBER}`)}
                  />
                </>
              ) : null}
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}
