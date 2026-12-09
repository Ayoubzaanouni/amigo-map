import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Screen } from '@/components/ui';
import { AudiencePicker, emptyAudience, type Audience } from '@/features/audience';
import { getActionErrorMessage } from '@/features/auth';
import { EventForm, useCreateEvent } from '@/features/events';
import { useTheme } from '@/theme';

export default function NewEventScreen() {
  const theme = useTheme();
  const createEvent = useCreateEvent();
  const [audience, setAudience] = useState<Audience>(emptyAudience);

  return (
    <Screen edges={['bottom']}>
      <EventForm
        submitLabel="Créer et inviter"
        submitting={createEvent.isPending}
        errorMessage={getActionErrorMessage(createEvent.error)}
        footer={
          <View style={{ gap: theme.spacing.sm }}>
            <AppText variant="label" color="textMuted">
              Qui inviter ?
            </AppText>
            <AudiencePicker
              value={audience}
              onChange={setAudience}
              wholeGroupLabel="Tout un groupe"
            />
          </View>
        }
        onSubmit={(input) =>
          createEvent.mutate(
            {
              input,
              invitees:
                audience.mode === 'people'
                  ? { recipientIds: audience.recipientIds, groupId: null, wholeGroup: false }
                  : {
                      recipientIds: [],
                      groupId: audience.groupId,
                      wholeGroup: audience.groupId !== null,
                    },
            },
            {
              onSuccess: (eventId) =>
                router.replace({ pathname: '/events/[eventId]', params: { eventId } }),
            },
          )
        }
      />
    </Screen>
  );
}
