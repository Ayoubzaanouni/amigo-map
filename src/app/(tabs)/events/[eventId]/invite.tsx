import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, InlineMessage, Screen } from '@/components/ui';
import { AudiencePicker, emptyAudience, isAudienceEmpty, type Audience } from '@/features/audience';
import { getActionErrorMessage } from '@/features/auth';
import { useInviteToEvent } from '@/features/events';
import { useTheme } from '@/theme';

export default function InviteToEventScreen() {
  const theme = useTheme();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const invite = useInviteToEvent(eventId);
  const [audience, setAudience] = useState<Audience>(emptyAudience);
  const error = getActionErrorMessage(invite.error);

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        <AudiencePicker value={audience} onChange={setAudience} wholeGroupLabel="Tout un groupe" />
        {error ? <InlineMessage tone="error" message={error} /> : null}
        <Button
          icon="personAdd"
          label="Inviter"
          disabled={isAudienceEmpty(audience)}
          loading={invite.isPending}
          onPress={() =>
            invite.mutate(
              audience.mode === 'people'
                ? { recipientIds: audience.recipientIds, groupId: null, wholeGroup: false }
                : { recipientIds: [], groupId: audience.groupId, wholeGroup: true },
              { onSuccess: () => router.back() },
            )
          }
        />
      </View>
    </Screen>
  );
}
