import * as Location from 'expo-location';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  InlineMessage,
  ListItem,
  Screen,
  SectionHeader,
  TextField,
} from '@/components/ui';
import { AudiencePicker, isAudienceEmpty, type Audience } from '@/features/audience';
import { getActionErrorMessage } from '@/features/auth';
import { CHECK_IN_KINDS, useSendCheckIn, type CheckInKind } from '@/features/check-ins';
import { requestForegroundPermission } from '@/features/live-location';
import { useTheme } from '@/theme';

/** Envoyer un check-in (« Je suis bien arrivé·e »…) à des amis ou à un groupe. */
export default function CheckInScreen() {
  const theme = useTheme();
  const { to } = useLocalSearchParams<{ to?: string }>();
  const [kind, setKind] = useState<CheckInKind>('arrived');
  const [audience, setAudience] = useState<Audience>({
    mode: 'people',
    recipientIds: to ? [to] : [],
  });
  const [placeLabel, setPlaceLabel] = useState('');
  const [message, setMessage] = useState('');
  const [withPosition, setWithPosition] = useState(false);
  const [locating, setLocating] = useState(false);
  const [positionError, setPositionError] = useState<string | null>(null);
  const send = useSendCheckIn();
  const error = positionError ?? getActionErrorMessage(send.error);

  const onSend = async () => {
    setPositionError(null);
    let position: { lat: number; lng: number; accuracyM: number | null } | null = null;
    if (withPosition) {
      setLocating(true);
      try {
        if (!(await requestForegroundPermission())) {
          setPositionError(
            'Autorisez la localisation pour joindre votre position, ou désactivez l’option.',
          );
          return;
        }
        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        position = {
          lat: current.coords.latitude,
          lng: current.coords.longitude,
          accuracyM: current.coords.accuracy ?? null,
        };
      } catch {
        setPositionError('Position introuvable. Réessayez à l’extérieur ou désactivez l’option.');
        return;
      } finally {
        setLocating(false);
      }
    }
    send.mutate(
      {
        kind,
        recipientIds: audience.mode === 'people' ? audience.recipientIds : [],
        groupId: audience.mode === 'group' ? audience.groupId : null,
        message: message.trim() || null,
        placeLabel: placeLabel.trim() || null,
        position,
      },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Check-in', headerShown: true }} />
      <View style={{ gap: theme.spacing.lg }}>
        <View style={{ gap: theme.spacing.sm }}>
          {CHECK_IN_KINDS.map((k) => {
            const active = k.value === kind;
            return (
              <Pressable
                key={k.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => setKind(k.value)}
                style={{
                  padding: theme.spacing.md,
                  borderRadius: theme.radius.lg,
                  borderWidth: 2,
                  borderColor: active ? theme.colors.primary : theme.colors.border,
                  backgroundColor: active ? theme.colors.primaryMuted : theme.colors.surface,
                }}>
                <AppText variant="bodyStrong" color={active ? 'primary' : 'text'}>
                  {k.emoji} {k.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <TextField
          label="Lieu (facultatif)"
          placeholder="Maison, gare, chez Léa…"
          value={placeLabel}
          onChangeText={setPlaceLabel}
          maxLength={120}
        />
        <TextField
          label="Message (facultatif)"
          placeholder="Merci pour la soirée !"
          value={message}
          onChangeText={setMessage}
          maxLength={140}
        />
        <Card>
          <ListItem
            title="Joindre ma position précise"
            subtitle="Vos destinataires pourront la voir sur la carte pendant 7 jours."
            trailing={
              <Switch
                accessibilityLabel="Joindre ma position précise"
                value={withPosition}
                onValueChange={setWithPosition}
                trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
              />
            }
          />
        </Card>

        <SectionHeader title="Destinataires" />
        <AudiencePicker value={audience} onChange={setAudience} />

        {error ? <InlineMessage tone="error" message={error} /> : null}
        <Button
          icon="checkIn"
          label="Envoyer le check-in"
          disabled={isAudienceEmpty(audience)}
          loading={send.isPending || locating}
          onPress={() => void onSend()}
        />
        <AppText variant="caption" color="textMuted" align="center">
          Un check-in est un message ponctuel : votre position n’est pas suivie ensuite.
        </AppText>
      </View>
    </Screen>
  );
}
