import { View } from 'react-native';

import {
  AppText,
  Avatar,
  Card,
  EmptyState,
  InlineMessage,
  ListItem,
  LoadingState,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { useOpenConversation } from '@/features/chat';
import { useFriendships } from '@/features/friends';
import { useMyGroups } from '@/features/groups';
import { useTheme } from '@/theme';

/** Démarrer une discussion privée avec un ami, ou ouvrir celle d'un groupe. */
export default function NewConversationScreen() {
  const theme = useTheme();
  const friends = useFriendships();
  const groups = useMyGroups();
  const open = useOpenConversation();

  if (friends.isPending || groups.isPending) return <LoadingState />;
  const accepted = (friends.data ?? []).filter((f) => f.status === 'accepted');
  const myGroups = groups.data ?? [];

  if (accepted.length === 0 && myGroups.length === 0) {
    return (
      <Screen scroll={false} edges={['bottom']}>
        <EmptyState
          icon="personAdd"
          title="Personne à qui écrire"
          description="Ajoutez des amis ou rejoignez un groupe pour discuter."
        />
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        {getActionErrorMessage(open.error) ? (
          <InlineMessage tone="error" message={getActionErrorMessage(open.error)!} />
        ) : null}
        {myGroups.length > 0 ? (
          <>
            <SectionHeader title="Discussions de groupe" />
            <Card>
              {myGroups.map((g) => (
                <ListItem
                  key={g.id}
                  title={g.name}
                  subtitle={`${g.memberCount} membre${g.memberCount > 1 ? 's' : ''}`}
                  leading={<Avatar name={g.name} uri={g.avatarUrl} size={40} />}
                  onPress={() => open.mutate({ groupId: g.id })}
                />
              ))}
            </Card>
          </>
        ) : null}
        {accepted.length > 0 ? (
          <>
            <SectionHeader title="Message privé" />
            <Card>
              {accepted.map((f) => (
                <ListItem
                  key={f.userId}
                  title={f.displayName}
                  subtitle={`@${f.username}`}
                  leading={<Avatar name={f.displayName} uri={f.avatarUrl} size={40} />}
                  onPress={() => open.mutate({ userId: f.userId })}
                />
              ))}
            </Card>
          </>
        ) : null}
        {open.isPending ? (
          <AppText color="textMuted" align="center">
            Ouverture…
          </AppText>
        ) : null}
      </View>
    </Screen>
  );
}
