import { Link, router } from 'expo-router';
import { View } from 'react-native';

import {
  AppText,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  InlineMessage,
  ListItem,
  LoadingState,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { getActionErrorMessage } from '@/features/auth';
import {
  GroupAvatar,
  ROLE_LABELS,
  useMyGroups,
  useReceivedGroupInvitations,
  useRespondToGroupInvitation,
} from '@/features/groups';
import { useTheme } from '@/theme';

export default function GroupsScreen() {
  const theme = useTheme();
  const groups = useMyGroups();
  const invitations = useReceivedGroupInvitations();
  const respond = useRespondToGroupInvitation();
  const respondError = getActionErrorMessage(respond.error);

  return (
    <Screen
      title="Groupes"
      headerRight={
        <View style={{ flexDirection: 'row' }}>
          <Button
            variant="ghost"
            icon="camera"
            label="Scanner"
            fullWidth={false}
            onPress={() => router.push('/scan')}
          />
          <Link href="/groups/friends" asChild>
            <Button variant="ghost" icon="personAdd" label="Amis" fullWidth={false} />
          </Link>
        </View>
      }>
      <View style={{ gap: theme.spacing.lg }}>
        {invitations.data && invitations.data.length > 0 ? (
          <View style={{ gap: theme.spacing.sm }}>
            <SectionHeader title={`Invitations (${invitations.data.length})`} />
            {respondError ? <InlineMessage tone="error" message={respondError} /> : null}
            {invitations.data.map((inv) => (
              <Card key={inv.id}>
                <ListItem
                  title={inv.groupName}
                  subtitle={`${inv.inviterName ?? 'Quelqu’un'} vous invite · ${inv.memberCount} membre${inv.memberCount > 1 ? 's' : ''}`}
                  leading={
                    <GroupAvatar
                      name={inv.groupName}
                      color={inv.groupColor}
                      uri={inv.groupAvatarUrl}
                      size={44}
                    />
                  }
                />
                <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      variant="secondary"
                      label="Refuser"
                      disabled={respond.isPending}
                      onPress={() => respond.mutate({ invitationId: inv.id, accept: false })}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      label="Rejoindre"
                      loading={respond.isPending && respond.variables?.invitationId === inv.id}
                      onPress={() => respond.mutate({ invitationId: inv.id, accept: true })}
                    />
                  </View>
                </View>
              </Card>
            ))}
          </View>
        ) : null}

        <SectionHeader
          title="Mes groupes"
          action={
            <Link href="/groups/new" asChild>
              <Button variant="ghost" icon="add" label="Créer" fullWidth={false} />
            </Link>
          }
        />
        {groups.isPending ? (
          <LoadingState />
        ) : groups.isError ? (
          <ErrorState
            message={toAppError(groups.error).userMessage}
            onRetry={() => groups.refetch()}
          />
        ) : groups.data.length === 0 ? (
          <EmptyState
            icon="groups"
            title="Aucun groupe pour l’instant"
            description="Amis d’enfance, famille, amis de voyage… Créez un groupe et invitez vos proches grâce à leur pseudo."
            actionLabel="Créer un groupe"
            onAction={() => router.push('/groups/new')}
          />
        ) : (
          <Card>
            {groups.data.map((group) => (
              <ListItem
                key={group.id}
                title={group.name}
                subtitle={`${group.memberCount} membre${group.memberCount > 1 ? 's' : ''}${group.description ? ` · ${group.description}` : ''}`}
                leading={
                  <GroupAvatar
                    name={group.name}
                    color={group.color}
                    uri={group.avatarUrl}
                    size={44}
                  />
                }
                trailing={
                  group.myRole !== 'member' ? (
                    <Badge label={ROLE_LABELS[group.myRole]} tone="primary" />
                  ) : null
                }
                chevron
                onPress={() =>
                  router.push({ pathname: '/groups/[groupId]', params: { groupId: group.id } })
                }
              />
            ))}
          </Card>
        )}
        <AppText variant="caption" color="textMuted" align="center">
          Faire partie d’un groupe ne partage jamais votre localisation : vous choisissez qui la
          voit.
        </AppText>
      </View>
    </Screen>
  );
}
