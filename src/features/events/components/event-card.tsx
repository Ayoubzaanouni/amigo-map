import { View } from 'react-native';

import { AppText, Badge, Card } from '@/components/ui';
import { useTheme } from '@/theme';

import { formatCounts, formatEventWhen, RSVP_TONES, STATUS_LABELS } from '../services/event-format';
import type { EventSummary } from '../types';

/** Carte d'une sortie dans la liste. */
export function EventCard({ event }: { event: EventSummary }) {
  const theme = useTheme();
  return (
    <Card style={{ borderLeftWidth: 4, borderLeftColor: event.groupColor ?? theme.colors.accent }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm }}>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText
            variant="heading"
            style={event.cancelled ? { textDecorationLine: 'line-through' } : null}>
            {event.title}
          </AppText>
          <AppText color="primary" variant="label">
            {formatEventWhen(event.startsAt, event.endsAt)}
          </AppText>
          {event.place.name || event.place.address ? (
            <AppText color="textMuted" numberOfLines={1}>
              {event.place.name ?? event.place.address}
            </AppText>
          ) : null}
        </View>
        {event.cancelled ? (
          <Badge label="Annulée" tone="danger" />
        ) : (
          <Badge label={STATUS_LABELS[event.myStatus]} tone={RSVP_TONES[event.myStatus]} />
        )}
      </View>
      <AppText variant="caption" color="textMuted">
        {event.myStatus === 'organizer' ? 'Vous organisez' : `Par ${event.organizerName}`}
        {event.groupName ? ` · ${event.groupName}` : ''} · {formatCounts(event.counts)}
      </AppText>
    </Card>
  );
}
