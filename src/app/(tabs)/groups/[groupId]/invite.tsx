import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import {
  AppText,
  Avatar,
  Button,
  Card,
  InlineMessage,
  ListItem,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { PersonSearch, useFriendships } from '@/features/friends';
import { useGroupMembers, useGroupPendingInvitations, useInviteToGroup } from '@/features/groups';
import { useTheme } from '@/theme';

export default function InviteToGroupScreen() {
  const theme = useTheme();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const members = useGroupMembers(groupId);
  const pending = useGroupPendingInvitations(groupId, true);
  const friends = useFriendships();
  const invite = useInviteToGroup(groupId);
  const errorMessage = getActionErrorMessage(invite.error);

  const memberIds = members.data?.map((m) => m.userId) ?? [];
  const pendingIds = pending.data?.map((p) => p.inviteeId) ?? [];
  const excluded = [...memberIds, ...pendingIds];
  const invitableFriends = (friends.data ?? []).filter(
    (f) => f.status === 'accepted' && !excluded.includes(f.userId),
  );

  const inviteButton = (userId: string) => (
    <Button
      label="Inviter"
      fullWidth={false}
      loading={invite.isPending && invite.variables === userId}
      onPress={() => invite.mutate(userId)}
    />
  );

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        {errorMessage ? <InlineMessage tone="error" message={errorMessage} /> : null}
        {invite.isSuccess ? <InlineMessage tone="success" message="Invitation envoyée." /> : null}

        <SectionHeader title="Rechercher par pseudo" />
        <PersonSearch excludeUserIds={excluded} renderAction={(p) => inviteButton(p.userId)} />

        <SectionHeader title="Mes amis" />
        {invitableFriends.length === 0 ? (
          <AppText color="textMuted">
            Tous vos amis font déjà partie du groupe ou sont invités.
          </AppText>
        ) : (
          <Card>
            {invitableFriends.map((f) => (
              <ListItem
                key={f.userId}
                title={f.displayName}
                subtitle={`@${f.username}`}
                leading={<Avatar name={f.displayName} uri={f.avatarUrl} size={40} />}
                trailing={inviteButton(f.userId)}
              />
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}
