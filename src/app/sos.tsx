import * as Location from 'expo-location';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { AppText, Button, Card, InlineMessage, LoadingState, Screen } from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { requestForegroundPermission, useStartShare, useStopShare } from '@/features/live-location';
import {
  EMERGENCY_NUMBER,
  SOS_HOLD_MS,
  SOS_SHARE_MINUTES,
  useEmergencyContacts,
  useResolveSos,
  useSosAlerts,
  useTriggerSos,
} from '@/features/safety';
import { useTheme } from '@/theme';

/** Position au mieux en 10 s ; l'alerte part même sans position. */
async function bestEffortPosition() {
  try {
    if (!(await requestForegroundPermission())) return null;
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 10_000));
    const current = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      timeout,
    ]);
    if (!current) return (await Location.getLastKnownPositionAsync())?.coords ?? null;
    return current.coords;
  } catch {
    return null;
  }
}

export default function SosScreen() {
  const theme = useTheme();
  const contacts = useEmergencyContacts();
  const alerts = useSosAlerts();
  const trigger = useTriggerSos();
  const resolve = useResolveSos();
  const startShare = useStartShare();
  const stopShare = useStopShare();
  const [sending, setSending] = useState(false);
  const [shareId, setShareId] = useState<string | null>(null);
  const error = getActionErrorMessage(trigger.error) ?? getActionErrorMessage(resolve.error);

  const mine = (contacts.data ?? []).filter((c) => c.direction === 'mine');
  const active = (alerts.data ?? []).find((a) => a.isMine && a.resolvedAt === null);
  const call112 = () => void Linking.openURL(`tel:${EMERGENCY_NUMBER}`);

  const onTrigger = async () => {
    setSending(true);
    try {
      const coords = await bestEffortPosition();
      await trigger.mutateAsync(
        coords
          ? { lat: coords.latitude, lng: coords.longitude, accuracyM: coords.accuracy ?? null }
          : null,
      );
      // Position en direct pendant 1 h avec les contacts d'urgence.
      const id = await startShare
        .mutateAsync({
          recipientIds: mine.map((c) => c.userId),
          groupId: null,
          duration: SOS_SHARE_MINUTES,
        })
        .catch(() => null);
      setShareId(id);
    } catch {
      // Erreur affichée via trigger.error.
    } finally {
      setSending(false);
    }
  };

  const onResolve = () =>
    resolve.mutate(undefined, {
      onSuccess: () => {
        if (shareId) stopShare.mutate(shareId);
        setShareId(null);
      },
    });

  if (contacts.isPending || alerts.isPending) return <LoadingState />;

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Alerte SOS', headerShown: true }} />
      <View style={{ gap: theme.spacing.lg }}>
        <Card style={{ gap: theme.spacing.sm }}>
          <AppText variant="bodyStrong">En danger immédiat ? Appelez les secours.</AppText>
          <AppText color="textMuted">
            Amigo prévient vos proches, pas les services d’urgence.
          </AppText>
          <Button
            variant="danger"
            icon="phone"
            label={`Appeler le ${EMERGENCY_NUMBER}`}
            onPress={call112}
          />
        </Card>

        {active ? (
          <Card style={{ gap: theme.spacing.md, borderColor: theme.colors.danger, borderWidth: 2 }}>
            <AppText variant="heading" color="danger">
              🆘 Alerte en cours
            </AppText>
            <AppText>
              Vos contacts d’urgence ont été prévenus
              {active.lat !== null ? ' avec votre position' : ''}. Votre position en direct leur est
              partagée pendant 1 h.
            </AppText>
            <Button
              icon="check"
              label="Je vais bien, terminer l’alerte"
              loading={resolve.isPending}
              onPress={onResolve}
            />
          </Card>
        ) : mine.length === 0 ? (
          <Card style={{ gap: theme.spacing.sm }}>
            <AppText variant="bodyStrong">Aucun contact d’urgence</AppText>
            <AppText color="textMuted">
              Choisissez les amis à prévenir en cas de problème. Ils recevront une alerte avec votre
              position.
            </AppText>
            <Button
              icon="personAdd"
              label="Choisir mes contacts d’urgence"
              onPress={() => router.push('/safety')}
            />
          </Card>
        ) : (
          <View style={{ alignItems: 'center', gap: theme.spacing.md }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Maintenir pour déclencher l’alerte SOS"
              accessibilityHint={`Maintenez ${SOS_HOLD_MS / 1000} secondes`}
              delayLongPress={SOS_HOLD_MS}
              onLongPress={() => void onTrigger()}
              disabled={sending}
              style={({ pressed }) => ({
                width: 200,
                height: 200,
                borderRadius: 100,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.colors.danger,
                opacity: sending ? 0.6 : pressed ? 0.85 : 1,
                transform: [{ scale: pressed ? 0.96 : 1 }],
              })}>
              <AppText variant="display" style={{ color: '#fff' }}>
                SOS
              </AppText>
              <AppText variant="caption" style={{ color: '#fff' }}>
                {sending ? 'Envoi…' : `Maintenir ${SOS_HOLD_MS / 1000} s`}
              </AppText>
            </Pressable>
            <AppText color="textMuted" align="center">
              Prévient {mine.map((c) => c.displayName).join(', ')} avec votre position et la partage
              en direct pendant 1 h.
            </AppText>
            <Button
              variant="ghost"
              label="Gérer mes contacts d’urgence"
              onPress={() => router.push('/safety')}
            />
          </View>
        )}
        {error ? <InlineMessage tone="error" message={error} /> : null}
      </View>
    </Screen>
  );
}
