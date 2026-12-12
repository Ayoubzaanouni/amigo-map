import { Link, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  ActionSheet,
  type ActionSheetAction,
  AppText,
  Avatar,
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
import { getActionErrorMessage, useCurrentUserId } from '@/features/auth';
import { useOpenConversation } from '@/features/chat';
import {
  canDeleteGroup,
  canDemoteAdmin,
  canEditGroup,
  canInvite,
  canPromoteToAdmin,
  canRemoveMember,
  canTransferOwnership,
  GroupAvatar,
  ROLE_LABELS,
  useCancelGroupInvitation,
  useDeleteGroup,
  useGroupMembers,
  useGroupPendingInvitations,
  useLeaveGroup,
  useMyGroup,
  useRemoveGroupMember,
  useSetGroupMemberRole,
  useTransferGroupOwnership,
  type GroupMember,
} from '@/features/groups';
import { InviteSheet } from '@/features/invites';
import { ReportSheet, useModerationActions, type ModerationTarget } from '@/features/moderation';
import { useTheme } from '@/theme';
import { confirm } from '@/utils/confirm';

export default function GroupDetailScreen() {
  const theme = useTheme();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const openChat = useOpenConversation();
  const me = useCurrentUserId();
  const group = useMyGroup(groupId);
  const members = useGroupMembers(groupId);
  const myRole = group.data?.myRole;
  const pending = useGroupPendingInvitations(groupId, canInvite(myRole));
  const [selected, setSelected] = useState<GroupMember | null>(null);
  const [qrVisible, setQrVisible] = useState(false);
  const [reportTarget, setReportTarget] = useState<ModerationTarget | null>(null);
  const moderation = useModerationActions(setReportTarget);

  const leave = useLeaveGroup();
  const deleteGroup = useDeleteGroup();
  const removeMember = useRemoveGroupMember(groupId);
  const setRole = useSetGroupMemberRole(groupId);
  const transfer = useTransferGroupOwnership(groupId);
  const cancelInvitation = useCancelGroupInvitation();
  const errorMessage = [leave, deleteGroup, removeMember, setRole, transfer, cancelInvitation]
    .map((m) => getActionErrorMessage(m.error))
    .find(Boolean);

  if (group.isPending) {
    return <LoadingState />;
  }
  if (group.isError) {
    return (
      <ErrorState message={toAppError(group.error).userMessage} onRetry={() => group.refetch()} />
    );
  }
  if (!group.data || !myRole) {
    return (
      <Screen scroll={false} edges={['bottom']}>
        <EmptyState
          icon="groups"
          title="Groupe introuvable"
          description="Ce groupe n’existe plus ou vous n’en faites plus partie."
        />
      </Screen>
    );
  }
  const current = group.data;

  const memberActions = (member: GroupMember): ActionSheetAction[] => {
    const isSelf = member.userId === me;
    const actions: ActionSheetAction[] = [];
    if (canPromoteToAdmin(myRole, member.role)) {
      actions.push({
        label: 'Nommer administrateur',
        onPress: () => setRole.mutate({ userId: member.userId, role: 'admin' }),
      });
    }
    if (canDemoteAdmin(myRole, member.role)) {
      actions.push({
        label: 'Retirer le rôle d’administrateur',
        onPress: () => setRole.mutate({ userId: member.userId, role: 'member' }),
      });
    }
    if (canTransferOwnership(myRole, member.role, isSelf)) {
      actions.push({
        label: 'Transférer la propriété',
        onPress: async () => {
          if (
            await confirm({
              title: `Transférer la propriété à ${member.displayName} ?`,
              message: 'Vous deviendrez administrateur.',
              confirmLabel: 'Transférer',
            })
          ) {
            transfer.mutate(member.userId);
          }
        },
      });
    }
    if (canRemoveMember(myRole, member.role, isSelf)) {
      actions.push({
        label: 'Exclure du groupe',
        destructive: true,
        onPress: async () => {
          if (
            await confirm({
              title: `Exclure ${member.displayName} ?`,
              confirmLabel: 'Exclure',
              destructive: true,
            })
          ) {
            removeMember.mutate(member.userId);
          }
        },
      });
    }
    if (!isSelf) {
      actions.push(
        ...moderation.actionsFor({ userId: member.userId, displayName: member.displayName }),
      );
    }
    return actions;
  };

  const onLeave = async () => {
    const message =
      myRole === 'owner'
        ? 'La propriété sera transmise à un administrateur ou au plus ancien membre. Si vous êtes seul, le groupe sera supprimé.'
        : undefined;
    if (
      await confirm({
        title: `Quitter « ${current.name} » ?`,
        message,
        confirmLabel: 'Quitter',
        destructive: true,
      })
    ) {
      leave.mutate(groupId, { onSuccess: () => router.back() });
    }
  };

  const onDelete = async () => {
    if (
      await confirm({
        title: `Supprimer « ${current.name} » ?`,
        message: 'Le groupe sera supprimé pour tous ses membres. Action irréversible.',
        confirmLabel: 'Supprimer',
        destructive: true,
      })
    ) {
      deleteGroup.mutate(groupId, { onSuccess: () => router.back() });
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen
        options={{
          title: current.name,
          headerRight: canEditGroup(myRole)
            ? () => (
                <Link href={{ pathname: '/groups/[groupId]/edit', params: { groupId } }} asChild>
                  <Button variant="ghost" label="Modifier" fullWidth={false} />
                </Link>
              )
            : undefined,
        }}
      />
      <View style={{ gap: theme.spacing.lg }}>
        <View style={{ alignItems: 'center', gap: theme.spacing.sm }}>
          <GroupAvatar
            name={current.name}
            color={current.color}
            uri={current.avatarUrl}
            size={88}
          />
          <AppText variant="title" align="center">
            {current.name}
          </AppText>
          {current.description ? (
            <AppText color="textMuted" align="center">
              {current.description}
            </AppText>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Button
              variant="secondary"
              icon="map"
              label="Carte du groupe"
              onPress={() => router.navigate({ pathname: '/', params: { groupId } })}
            />
          </View>
          {canInvite(myRole) ? (
            <View style={{ flex: 1 }}>
              <Link href={{ pathname: '/groups/[groupId]/invite', params: { groupId } }} asChild>
                <Button icon="personAdd" label="Inviter" />
              </Link>
            </View>
          ) : null}
        </View>

        <Button
          variant="secondary"
          icon="messages"
          label="Discussion du groupe"
          loading={openChat.isPending}
          onPress={() => openChat.mutate({ groupId })}
        />

        {canInvite(myRole) ? (
          <Button
            variant="secondary"
            icon="send"
            label="QR code / lien d’invitation"
            onPress={() => setQrVisible(true)}
          />
        ) : null}

        {errorMessage ? <InlineMessage tone="error" message={errorMessage} /> : null}

        <SectionHeader title={`Membres (${members.data?.length ?? current.memberCount})`} />
        {members.isPending ? (
          <LoadingState />
        ) : (
          <Card>
            {(members.data ?? []).map((member) => {
              const actions = memberActions(member);
              return (
                <ListItem
                  key={member.userId}
                  title={member.userId === me ? `${member.displayName} (vous)` : member.displayName}
                  subtitle={`@${member.username}`}
                  leading={<Avatar name={member.displayName} uri={member.avatarUrl} size={40} />}
                  trailing={
                    member.role !== 'member' ? (
                      <Badge
                        label={ROLE_LABELS[member.role]}
                        tone={member.role === 'owner' ? 'primary' : 'neutral'}
                      />
                    ) : null
                  }
                  onPress={actions.length > 0 ? () => setSelected(member) : undefined}
                  accessibilityHint={
                    actions.length > 0 ? 'Ouvre les actions sur ce membre' : undefined
                  }
                />
              );
            })}
          </Card>
        )}

        {pending.data && pending.data.length > 0 ? (
          <>
            <SectionHeader title="Invitations en attente" />
            <Card>
              {pending.data.map((inv) => (
                <ListItem
                  key={inv.id}
                  title={inv.displayName}
                  subtitle={`@${inv.username}`}
                  leading={<Avatar name={inv.displayName} uri={inv.avatarUrl} size={40} />}
                  trailing={
                    <Button
                      variant="ghost"
                      label="Annuler"
                      fullWidth={false}
                      loading={cancelInvitation.isPending && cancelInvitation.variables === inv.id}
                      onPress={() => cancelInvitation.mutate(inv.id)}
                    />
                  }
                />
              ))}
            </Card>
          </>
        ) : null}

        <Button
          variant="secondary"
          icon="logout"
          label="Quitter le groupe"
          loading={leave.isPending}
          onPress={onLeave}
        />
        {canDeleteGroup(myRole) ? (
          <Button
            variant="danger"
            icon="delete"
            label="Supprimer le groupe"
            loading={deleteGroup.isPending}
            onPress={onDelete}
          />
        ) : null}
      </View>

      <ReportSheet target={reportTarget} onClose={() => setReportTarget(null)} />
      <InviteSheet
        visible={qrVisible}
        onClose={() => setQrVisible(false)}
        kind="group"
        targetId={groupId}
        name={current.name}
      />
      <ActionSheet
        visible={selected !== null}
        title={selected?.displayName}
        actions={selected ? memberActions(selected) : []}
        onClose={() => setSelected(null)}
      />
    </Screen>
  );
}
