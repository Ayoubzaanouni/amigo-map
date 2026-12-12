import { View } from 'react-native';

import {
  AppText,
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  InlineMessage,
  ListItem,
  LoadingState,
  Screen,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { getActionErrorMessage } from '@/features/auth';
import { useBlockedUsers, useUnblockUser } from '@/features/moderation';
import { useTheme } from '@/theme';

export default function BlockedUsersScreen() {
  const theme = useTheme();
  const blocked = useBlockedUsers();
  const unblock = useUnblockUser();
  const error = getActionErrorMessage(unblock.error);

  return (
    <Screen edges={['bottom']}>
      {blocked.isPending ? (
        <LoadingState />
      ) : blocked.isError ? (
        <ErrorState
          message={toAppError(blocked.error).userMessage}
          onRetry={() => blocked.refetch()}
        />
      ) : blocked.data.length === 0 ? (
        <EmptyState
          icon="shield"
          title="Personne n’est bloqué"
          description="Vous pouvez bloquer quelqu’un depuis une conversation, un groupe ou votre liste d’amis."
        />
      ) : (
        <View style={{ gap: theme.spacing.md }}>
          <AppText color="textMuted">
            Ces personnes ne peuvent ni vous contacter, ni vous inviter, ni voir votre localisation,
            et vous ne voyez plus leurs messages.
          </AppText>
          {error ? <InlineMessage tone="error" message={error} /> : null}
          <Card>
            {blocked.data.map((u) => (
              <ListItem
                key={u.userId}
                title={u.displayName}
                subtitle={`@${u.username}`}
                leading={<Avatar name={u.displayName} uri={u.avatarUrl} size={40} />}
                trailing={
                  <Button
                    variant="ghost"
                    label="Débloquer"
                    fullWidth={false}
                    loading={unblock.isPending && unblock.variables === u.userId}
                    onPress={() => unblock.mutate(u.userId)}
                  />
                }
              />
            ))}
          </Card>
        </View>
      )}
    </Screen>
  );
}
