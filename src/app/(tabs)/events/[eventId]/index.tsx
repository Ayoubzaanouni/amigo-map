import { Link, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';

import {
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  InlineMessage,
  ListItem,
  LoadingState,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { getActionErrorMessage } from '@/features/auth';
import { useEventConversation } from '@/features/chat';
import { itemsSummary, useEventItems } from '@/features/event-items';
import { formatMoney, useExpenseBook } from '@/features/expenses';
import {
  formatEventWhen,
  RSVP_TONES,
  STATUS_LABELS,
  useCancelEvent,
  useDeleteEvent,
  useEvent,
  useEventParticipants,
  useRespondToEvent,
  type ParticipantStatus,
  type RsvpStatus,
} from '@/features/events';
import { directionsUrl } from '@/features/locations';
import { InviteSheet } from '@/features/invites';
import { useTheme } from '@/theme';
import { confirm } from '@/utils/confirm';

const ORDER: ParticipantStatus[] = ['organizer', 'accepted', 'maybe', 'pending', 'declined'];
const ANSWERS: { status: Exclude<RsvpStatus, 'pending'>; label: string }[] = [
  { status: 'accepted', label: 'J’accepte' },
  { status: 'maybe', label: 'Peut-être' },
  { status: 'declined', label: 'Je refuse' },
];

export default function EventDetailScreen() {
  const theme = useTheme();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const event = useEvent(eventId);
  const items = useEventItems(eventId);
  const participants = useEventParticipants(eventId);
  const respond = useRespondToEvent(eventId);
  const cancel = useCancelEvent();
  const remove = useDeleteEvent();
  const conversation = useEventConversation(eventId);
  const expenseBook = useExpenseBook(eventId);
  const [qrVisible, setQrVisible] = useState(false);
  const error = [respond, cancel, remove].map((m) => getActionErrorMessage(m.error)).find(Boolean);

  if (event.isPending) return <LoadingState />;
  if (event.isError) {
    return (
      <ErrorState message={toAppError(event.error).userMessage} onRetry={() => event.refetch()} />
    );
  }
  const e = event.data;
  if (!e) {
    return (
      <Screen scroll={false} edges={['bottom']}>
        <EmptyState
          icon="events"
          title="Sortie introuvable"
          description="Cette sortie a été supprimée ou vous n’y êtes plus invité."
        />
      </Screen>
    );
  }
  const isOrganizer = e.myStatus === 'organizer';
  const sorted = [...(participants.data ?? [])].sort(
    (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status),
  );
  const hasCoordinates = e.place.lat !== null && e.place.lng !== null;

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        {e.cancelled ? <InlineMessage tone="error" message="Cette sortie a été annulée." /> : null}
        {error ? <InlineMessage tone="error" message={error} /> : null}

        <View style={{ gap: theme.spacing.xs }}>
          <AppText variant="title">{e.title}</AppText>
          <AppText variant="bodyStrong" color="primary">
            {formatEventWhen(e.startsAt, e.endsAt)}
          </AppText>
          <AppText color="textMuted">
            Organisée par {isOrganizer ? 'vous' : e.organizerName}
            {e.groupName ? ` · ${e.groupName}` : ''}
          </AppText>
        </View>

        {e.place.name || e.place.address ? (
          <Card>
            <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
              <Icon name="pin" color="primary" />
              <View style={{ flex: 1 }}>
                {e.place.name ? <AppText variant="bodyStrong">{e.place.name}</AppText> : null}
                {e.place.address ? <AppText color="textMuted">{e.place.address}</AppText> : null}
              </View>
            </View>
            {hasCoordinates ? (
              <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Button
                    variant="secondary"
                    icon="map"
                    label="Sur la carte"
                    onPress={() =>
                      router.navigate({
                        pathname: '/',
                        params: { focusLat: String(e.place.lat), focusLng: String(e.place.lng) },
                      })
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    variant="secondary"
                    icon="pin"
                    label="Itinéraire"
                    onPress={() =>
                      Linking.openURL(directionsUrl(e.place.lat!, e.place.lng!, Platform.OS))
                    }
                  />
                </View>
              </View>
            ) : null}
          </Card>
        ) : null}

        {conversation.data ? (
          <Button
            icon="messages"
            label="Discussion de la sortie"
            onPress={() =>
              router.push({
                pathname: '/messages/[conversationId]',
                params: { conversationId: conversation.data! },
              })
            }
          />
        ) : null}

        {e.myStatus !== 'declined' ? (
          <Button
            variant="secondary"
            icon="celebration"
            label={
              expenseBook.data
                ? `Dépenses partagées · ${formatMoney(expenseBook.data.totalCents, expenseBook.data.currency)}`
                : 'Partager les dépenses (Tricount)'
            }
            onPress={() =>
              router.push({ pathname: '/events/[eventId]/expenses', params: { eventId } })
            }
          />
        ) : null}

        {e.myStatus !== 'declined' ? (
          <Button
            variant="secondary"
            icon="check"
            label={itemsSummary(items.data ?? [])}
            onPress={() =>
              router.push({ pathname: '/events/[eventId]/items', params: { eventId } })
            }
          />
        ) : null}

        {e.description ? <AppText>{e.description}</AppText> : null}
        {e.extraInfo ? (
          <Card>
            <AppText variant="label" color="textMuted">
              Informations complémentaires
            </AppText>
            <AppText>{e.extraInfo}</AppText>
          </Card>
        ) : null}

        {!isOrganizer && !e.cancelled ? (
          <View style={{ gap: theme.spacing.sm }}>
            <SectionHeader title="Votre réponse" />
            <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
              {ANSWERS.map((answer) => (
                <View key={answer.status} style={{ flex: 1 }}>
                  <Button
                    variant={e.myStatus === answer.status ? 'primary' : 'secondary'}
                    label={answer.label}
                    loading={respond.isPending && respond.variables === answer.status}
                    onPress={() => respond.mutate(answer.status)}
                  />
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <SectionHeader
          title={`Participants (${sorted.length})`}
          action={
            isOrganizer && !e.cancelled ? (
              <Link href={{ pathname: '/events/[eventId]/invite', params: { eventId } }} asChild>
                <Button variant="ghost" icon="personAdd" label="Inviter" fullWidth={false} />
              </Link>
            ) : undefined
          }
        />
        {isOrganizer && !e.cancelled ? (
          <Button
            variant="secondary"
            icon="send"
            label="QR code / lien d’invitation"
            onPress={() => setQrVisible(true)}
          />
        ) : null}
        <Card>
          {sorted.map((p) => (
            <ListItem
              key={p.userId}
              title={p.displayName}
              subtitle={`@${p.username}`}
              leading={<Avatar name={p.displayName} uri={p.avatarUrl} size={36} />}
              trailing={<Badge label={STATUS_LABELS[p.status]} tone={RSVP_TONES[p.status]} />}
            />
          ))}
        </Card>

        {isOrganizer ? (
          <View style={{ gap: theme.spacing.sm }}>
            {!e.cancelled ? (
              <>
                <Link href={{ pathname: '/events/[eventId]/edit', params: { eventId } }} asChild>
                  <Button variant="secondary" icon="edit" label="Modifier (lieu, horaire…)" />
                </Link>
                <Button
                  variant="danger"
                  icon="cancel"
                  label="Annuler la sortie"
                  loading={cancel.isPending}
                  onPress={async () => {
                    if (
                      await confirm({
                        title: 'Annuler la sortie ?',
                        message: 'Les invités seront prévenus.',
                        confirmLabel: 'Annuler la sortie',
                        destructive: true,
                      })
                    ) {
                      cancel.mutate(eventId);
                    }
                  }}
                />
              </>
            ) : null}
            <Button
              variant="ghost"
              icon="delete"
              label="Supprimer définitivement"
              loading={remove.isPending}
              onPress={async () => {
                if (
                  await confirm({
                    title: 'Supprimer la sortie ?',
                    message: 'La sortie et sa conversation seront supprimées pour tous.',
                    confirmLabel: 'Supprimer',
                    destructive: true,
                  })
                ) {
                  remove.mutate(eventId, { onSuccess: () => router.back() });
                }
              }}
            />
          </View>
        ) : null}
      </View>
      <InviteSheet
        visible={qrVisible}
        onClose={() => setQrVisible(false)}
        kind="event"
        targetId={eventId}
        name={e.title}
      />
    </Screen>
  );
}
