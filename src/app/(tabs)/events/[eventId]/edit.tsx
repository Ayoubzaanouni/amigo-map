import { router, useLocalSearchParams } from 'expo-router';

import { EmptyState, LoadingState, Screen } from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { EventForm, useEvent, useUpdateEvent } from '@/features/events';

export default function EditEventScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const event = useEvent(eventId);
  const updateEvent = useUpdateEvent(eventId);

  if (event.isPending) return <LoadingState />;
  const e = event.data;
  if (!e || e.myStatus !== 'organizer' || e.cancelled) {
    return (
      <Screen scroll={false} edges={['bottom']}>
        <EmptyState
          icon="events"
          title="Modification impossible"
          description="Seul l’organisateur peut modifier une sortie non annulée."
        />
      </Screen>
    );
  }
  return (
    <Screen edges={['bottom']}>
      <EventForm
        initialValues={{
          title: e.title,
          description: e.description ?? '',
          placeName: e.place.name ?? '',
          place: e.place.lat !== null ? e.place : null,
          startsAt: new Date(e.startsAt),
          endsAt: e.endsAt ? new Date(e.endsAt) : null,
          extraInfo: e.extraInfo ?? '',
        }}
        submitLabel="Enregistrer"
        submitting={updateEvent.isPending}
        errorMessage={getActionErrorMessage(updateEvent.error)}
        onSubmit={(input) => updateEvent.mutate(input, { onSuccess: () => router.back() })}
      />
    </Screen>
  );
}
