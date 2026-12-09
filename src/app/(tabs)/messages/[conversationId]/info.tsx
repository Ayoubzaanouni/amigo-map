import { router, useLocalSearchParams } from 'expo-router';
import { Switch, View } from 'react-native';

import {
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  ListItem,
  LoadingState,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { useConversationMembers, useConversations, useToggleMute } from '@/features/chat';
import {
  formatEventWhen,
  RSVP_TONES,
  STATUS_LABELS,
  useEvent,
  type ParticipantStatus,
} from '@/features/events';
import { useTheme } from '@/theme';

function EventSummary({ eventId }: { eventId: string }) {
  const theme = useTheme();
  const event = useEvent(eventId);
  if (!event.data) return null;
  const e = event.data;
  return (
    <Card>
      <AppText variant="heading">{e.title}</AppText>
      <AppText color="primary" variant="label">
        {formatEventWhen(e.startsAt, e.endsAt)}
      </AppText>
      {e.place.name || e.place.address ? (
        <AppText color="textMuted">
          {[e.place.name, e.place.address].filter(Boolean).join(' · ')}
        </AppText>
      ) : null}
      {e.cancelled ? <Badge label="Annulée" tone="danger" /> : null}
      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            variant="secondary"
            icon="events"
            label="Voir la sortie"
            onPress={() => router.push({ pathname: '/events/[eventId]', params: { eventId } })}
          />
        </View>
        {e.place.lat !== null && e.place.lng !== null ? (
          <View style={{ flex: 1 }}>
            <Button
              variant="secondary"
              icon="map"
              label="Carte"
              onPress={() =>
                router.navigate({
                  pathname: '/',
                  params: { focusLat: String(e.place.lat), focusLng: String(e.place.lng) },
                })
              }
            />
          </View>
        ) : null}
      </View>
    </Card>
  );
}

export default function ConversationInfoScreen() {
  const theme = useTheme();
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const conversations = useConversations();
  const conversation = conversations.data?.find((c) => c.id === conversationId);
  const members = useConversationMembers(conversationId);
  const toggleMute = useToggleMute(conversationId);

  if (!conversation || members.isPending) return <LoadingState />;

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        {conversation.eventId ? <EventSummary eventId={conversation.eventId} /> : null}

        <Card>
          <ListItem
            title="Mettre en sourdine"
            subtitle="Plus de notification pour cette conversation"
            trailing={
              <Switch
                accessibilityLabel="Mettre en sourdine"
                value={conversation.muted}
                onValueChange={(v) => toggleMute.mutate(v)}
                trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
              />
            }
          />
        </Card>

        <SectionHeader title={`Participants (${members.data?.length ?? 0})`} />
        <Card>
          {(members.data ?? []).map((m) => {
            const status = (m.eventStatus ?? 'pending') as ParticipantStatus;
            return (
              <ListItem
                key={m.userId}
                title={m.displayName}
                subtitle={`@${m.username}`}
                leading={<Avatar name={m.displayName} uri={m.avatarUrl} size={36} />}
                trailing={
                  conversation.eventId ? (
                    <Badge label={STATUS_LABELS[status]} tone={RSVP_TONES[status]} />
                  ) : null
                }
              />
            );
          })}
        </Card>
        <AppText variant="caption" color="textMuted">
          La conversation reste accessible après la sortie. Elle est supprimée si l’organisateur
          supprime la sortie.
        </AppText>
      </View>
    </Screen>
  );
}
