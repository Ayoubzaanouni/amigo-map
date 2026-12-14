import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, Card, InlineMessage, SegmentedControl } from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { useTheme } from '@/theme';

import { useMyBubble, useStartBubble, useStopBubble } from '../hooks/use-live-location';
import { BUBBLE_HOURS, BUBBLE_RADII, formatRadius } from '../services/bubble';
import type { BubbleHours, BubbleRadius } from '../types';

const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/**
 * Bulle : pendant un partage, montrer une zone approximative au lieu de sa
 * position exacte (inspiré des « Bubbles » de Life360).
 */
export function BubbleCard() {
  const theme = useTheme();
  const bubble = useMyBubble();
  const start = useStartBubble();
  const stop = useStopBubble();
  const [radius, setRadius] = useState<BubbleRadius>(3000);
  const [hours, setHours] = useState<BubbleHours>(3);
  const error = [start, stop].map((m) => getActionErrorMessage(m.error)).find(Boolean);

  return (
    <Card style={{ gap: theme.spacing.sm }}>
      <AppText variant="heading">🫧 Bulle</AppText>
      {bubble.data ? (
        <>
          <AppText>
            Vos proches voient seulement une zone de {formatRadius(bubble.data.radiusM)} jusqu’à{' '}
            {time.format(new Date(bubble.data.expiresAt))}.
          </AppText>
          <AppText variant="caption" color="textMuted">
            La bulle éclate si vous sortez de la zone ou si vous déclenchez un SOS.
          </AppText>
          <Button
            variant="secondary"
            label="Éclater la bulle"
            loading={stop.isPending}
            onPress={() => stop.mutate()}
          />
        </>
      ) : (
        <>
          <AppText color="textMuted">
            Besoin d’un peu d’intimité ? Montrez une zone approximative au lieu de votre position
            exacte, sans arrêter le partage.
          </AppText>
          <View style={{ gap: theme.spacing.sm }}>
            <SegmentedControl
              accessibilityLabel="Taille de la bulle"
              options={BUBBLE_RADII.map((r) => ({ value: String(r.value), label: r.label }))}
              value={String(radius)}
              onChange={(v) => setRadius(Number(v) as BubbleRadius)}
            />
            <SegmentedControl
              accessibilityLabel="Durée de la bulle"
              options={BUBBLE_HOURS.map((h) => ({ value: String(h.value), label: h.label }))}
              value={String(hours)}
              onChange={(v) => setHours(Number(v) as BubbleHours)}
            />
          </View>
          <Button
            variant="secondary"
            label={`Créer une bulle de ${formatRadius(radius)}`}
            loading={start.isPending}
            onPress={() => start.mutate({ radiusM: radius, hours })}
          />
          <AppText variant="caption" color="textMuted">
            Le centre de la zone est décalé au hasard. Elle éclate si vous en sortez ou si vous
            déclenchez un SOS.
          </AppText>
        </>
      )}
      {error ? <InlineMessage tone="error" message={error} /> : null}
    </Card>
  );
}
