import { Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  AppText,
  Badge,
  Button,
  Card,
  Icon,
  InlineMessage,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { AudiencePicker, emptyAudience, isAudienceEmpty, type Audience } from '@/features/audience';
import { getActionErrorMessage } from '@/features/auth';
import {
  BubbleCard,
  DURATION_OPTIONS,
  formatShareEnd,
  requestBackgroundPermission,
  useActiveShares,
  useStartShare,
  useStopShare,
  useTrackingStore,
  type ShareDuration,
} from '@/features/live-location';
import { useTheme } from '@/theme';

export default function LiveShareScreen() {
  const theme = useTheme();
  const [audience, setAudience] = useState<Audience>(emptyAudience);
  const [duration, setDuration] = useState<ShareDuration>(60);
  const shares = useActiveShares();
  const start = useStartShare();
  const stop = useStopShare();
  const tracking = useTrackingStore();
  const [backgroundAsked, setBackgroundAsked] = useState(false);
  const error = getActionErrorMessage(start.error) ?? getActionErrorMessage(stop.error);

  const onStart = () =>
    start.mutate(
      audience.mode === 'people'
        ? { recipientIds: audience.recipientIds, groupId: null, duration }
        : { recipientIds: [], groupId: audience.groupId, duration },
      { onSuccess: () => setAudience(emptyAudience) },
    );

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Position en direct', headerShown: true }} />
      <View style={{ gap: theme.spacing.lg }}>
        {error ? <InlineMessage tone="error" message={error} /> : null}

        {(shares.data ?? []).length > 0 ? (
          <>
            <SectionHeader title="Partages en cours" />
            {(shares.data ?? []).map((share) => (
              <Card key={share.id}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
                  <Icon name="liveLocation" color="success" />
                  <AppText variant="bodyStrong" style={{ flex: 1 }}>
                    {share.groupName ?? share.recipientNames.slice(0, 3).join(', ')}
                    {share.groupName === null && share.recipientCount > 3
                      ? ` +${share.recipientCount - 3}`
                      : ''}
                  </AppText>
                  <Badge label={formatShareEnd(share.expiresAt)} tone="success" />
                </View>
                <Button
                  variant="danger"
                  icon="stop"
                  label="Arrêter ce partage"
                  loading={stop.isPending && stop.variables === share.id}
                  onPress={() => stop.mutate(share.id)}
                />
              </Card>
            ))}
            <InlineMessage
              tone={tracking.mode === 'off' ? 'error' : 'info'}
              message={
                tracking.mode === 'background'
                  ? 'Suivi actif, y compris app fermée. Le système peut toutefois le suspendre : vos amis voient l’heure de votre dernière position.'
                  : tracking.mode === 'foreground'
                    ? 'Suivi actif uniquement quand Amigo est ouvert. Autorisez « Toujours » pour continuer app fermée.'
                    : 'Le suivi est arrêté sur ce téléphone : rouvrez l’app ou vérifiez l’autorisation de localisation.'
              }
            />
            {tracking.mode === 'foreground' && !backgroundAsked ? (
              <Button
                variant="secondary"
                label="Continuer le partage app fermée"
                onPress={async () => {
                  setBackgroundAsked(true);
                  await requestBackgroundPermission();
                }}
              />
            ) : null}
            <BubbleCard />
          </>
        ) : null}

        <SectionHeader title="Nouveau partage" />
        <AudiencePicker value={audience} onChange={setAudience} />

        <SectionHeader title="Durée" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {DURATION_OPTIONS.map((option) => {
            const selected = option.value === duration;
            return (
              <Pressable
                key={option.label}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => setDuration(option.value)}
                style={{
                  paddingHorizontal: theme.spacing.md,
                  paddingVertical: theme.spacing.sm,
                  borderRadius: theme.radius.full,
                  borderWidth: 1,
                  borderColor: selected ? theme.colors.primary : theme.colors.border,
                  backgroundColor: selected ? theme.colors.primaryMuted : theme.colors.surface,
                }}>
                <AppText variant="label" color={selected ? 'primary' : 'text'}>
                  {option.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <Button
          icon="liveLocation"
          label={
            audience.mode === 'people'
              ? `Partager avec ${audience.recipientIds.length} personne${audience.recipientIds.length > 1 ? 's' : ''}`
              : 'Partager avec le groupe'
          }
          disabled={isAudienceEmpty(audience)}
          loading={start.isPending}
          onPress={onStart}
        />
        <AppText variant="caption" color="textMuted">
          Votre position est envoyée au plus toutes les 30 secondes et seulement si vous vous
          déplacez, pour économiser la batterie. Le partage s’arrête automatiquement à la fin de la
          durée choisie.
        </AppText>
      </View>
    </Screen>
  );
}
