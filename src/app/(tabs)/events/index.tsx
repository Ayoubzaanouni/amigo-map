import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SegmentedControl,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { EventCard, useMyEvents } from '@/features/events';
import { NotificationBell } from '@/features/notifications';
import { useTheme } from '@/theme';

export default function EventsScreen() {
  const theme = useTheme();
  const [past, setPast] = useState(false);
  const events = useMyEvents(past);

  return (
    <Screen
      title="Sorties"
      headerRight={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.lg }}>
          <NotificationBell />
          <Link href="/events/new" asChild>
            <Button icon="add" label="Proposer" fullWidth={false} />
          </Link>
        </View>
      }>
      <View style={{ gap: theme.spacing.lg }}>
        <SegmentedControl
          accessibilityLabel="Période"
          options={[
            { value: 'upcoming', label: 'À venir' },
            { value: 'past', label: 'Passées' },
          ]}
          value={past ? 'past' : 'upcoming'}
          onChange={(v) => setPast(v === 'past')}
        />
        {events.isPending ? (
          <LoadingState />
        ) : events.isError ? (
          <ErrorState
            message={toAppError(events.error).userMessage}
            onRetry={() => events.refetch()}
          />
        ) : events.data.length === 0 ? (
          past ? (
            <EmptyState
              icon="schedule"
              title="Aucune sortie passée"
              description="Vos sorties terminées apparaîtront ici, avec leur conversation."
            />
          ) : (
            <EmptyState
              icon="celebration"
              title="Aucune sortie prévue"
              description="Restaurant vendredi soir, week-end à Barcelone, randonnée dimanche… Proposez une sortie à vos amis."
              actionLabel="Proposer une sortie"
              onAction={() => router.push('/events/new')}
            />
          )
        ) : (
          events.data.map((event) => (
            <Pressable
              key={event.id}
              accessibilityRole="button"
              accessibilityLabel={`Sortie ${event.title}`}
              onPress={() =>
                router.push({ pathname: '/events/[eventId]', params: { eventId: event.id } })
              }>
              <EventCard event={event} />
            </Pressable>
          ))
        )}
      </View>
    </Screen>
  );
}
