import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  Icon,
  InlineMessage,
  ListItem,
  Screen,
  SectionHeader,
  SegmentedControl,
} from '@/components/ui';
import { getActionErrorMessage, useSessionStore } from '@/features/auth';
import { useFriendships } from '@/features/friends';
import { GroupAvatar, useGroupMembers, useMyGroups } from '@/features/groups';
import {
  DURATION_OPTIONS,
  formatShareEnd,
  requestBackgroundPermission,
  toggleRecipient,
  useActiveShares,
  useStartShare,
  useStopShare,
  useTrackingStore,
  type ShareDuration,
} from '@/features/live-location';
import { useTheme } from '@/theme';

type Target = 'people' | 'group';

function Check({ checked }: { checked: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: checked ? theme.colors.primary : theme.colors.border,
        backgroundColor: checked ? theme.colors.primary : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {checked ? <Icon name="check" size={14} color="onPrimary" /> : null}
    </View>
  );
}

/** Membres d'un groupe sélectionnables (partage avec certains membres seulement). */
function GroupMembersPicker({
  groupId,
  selected,
  onToggle,
  me,
}: {
  groupId: string;
  selected: string[];
  onToggle: (id: string) => void;
  me: string | undefined;
}) {
  const members = useGroupMembers(groupId);
  return (
    <>
      {(members.data ?? [])
        .filter((m) => m.userId !== me)
        .map((m) => (
          <ListItem
            key={m.userId}
            title={m.displayName}
            subtitle={`@${m.username}`}
            leading={<Avatar name={m.displayName} uri={m.avatarUrl} size={36} />}
            trailing={<Check checked={selected.includes(m.userId)} />}
            onPress={() => onToggle(m.userId)}
          />
        ))}
    </>
  );
}

export default function LiveShareScreen() {
  const theme = useTheme();
  const [target, setTarget] = useState<Target>('people');
  const [recipients, setRecipients] = useState<string[]>([]);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const [duration, setDuration] = useState<ShareDuration>(60);
  const friends = useFriendships();
  const groups = useMyGroups();
  const shares = useActiveShares();
  const start = useStartShare();
  const stop = useStopShare();
  const tracking = useTrackingStore();
  const [backgroundAsked, setBackgroundAsked] = useState(false);
  const error = getActionErrorMessage(start.error) ?? getActionErrorMessage(stop.error);
  const me = useSessionStore((s) => s.session?.userId);

  const acceptedFriends = useMemo(
    () => (friends.data ?? []).filter((f) => f.status === 'accepted'),
    [friends.data],
  );
  const canStart = target === 'people' ? recipients.length > 0 : groupId !== null;

  const onStart = () =>
    start.mutate(
      target === 'people'
        ? { recipientIds: recipients, groupId: null, duration }
        : { recipientIds: [], groupId, duration },
      {
        onSuccess: () => {
          setRecipients([]);
          setGroupId(null);
        },
      },
    );

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Position en direct', headerShown: true }} />
      <View style={{ gap: theme.spacing.lg }}>
        {error ? <InlineMessage tone="error" message={error} /> : null}

        {(shares.data ?? []).length > 0 ? (
          <>
            <SectionHeader title="Partages en cours" />
            {(shares.data ?? []).map((share) => (
              <Card key={share.id}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
                  <Icon name="liveLocation" color="success" />
                  <AppText variant="bodyStrong" style={{ flex: 1 }}>
                    {share.groupName ?? share.recipientNames.slice(0, 3).join(', ')}
                    {share.groupName === null && share.recipientCount > 3
                      ? ` +${share.recipientCount - 3}`
                      : ''}
                  </AppText>
                  <Badge label={formatShareEnd(share.expiresAt)} tone="success" />
                </View>
                <Button
                  variant="danger"
                  icon="stop"
                  label="Arrêter ce partage"
                  loading={stop.isPending && stop.variables === share.id}
                  onPress={() => stop.mutate(share.id)}
                />
              </Card>
            ))}
            <InlineMessage
              tone={tracking.mode === 'off' ? 'error' : 'info'}
              message={
                tracking.mode === 'background'
                  ? 'Suivi actif, y compris app fermée. Le système peut toutefois le suspendre : vos amis voient l’heure de votre dernière position.'
                  : tracking.mode === 'foreground'
                    ? 'Suivi actif uniquement quand Amigo est ouvert. Autorisez « Toujours » pour continuer app fermée.'
                    : 'Le suivi est arrêté sur ce téléphone : rouvrez l’app ou vérifiez l’autorisation de localisation.'
              }
            />
            {tracking.mode === 'foreground' && !backgroundAsked ? (
              <Button
                variant="secondary"
                label="Continuer le partage app fermée"
                onPress={async () => {
                  setBackgroundAsked(true);
                  await requestBackgroundPermission();
                }}
              />
            ) : null}
          </>
        ) : null}

        <SectionHeader title="Nouveau partage" />
        <SegmentedControl
          accessibilityLabel="Avec qui partager"
          options={[
            { value: 'people', label: 'Des personnes' },
            { value: 'group', label: 'Un groupe entier' },
          ]}
          value={target}
          onChange={setTarget}
        />

        {target === 'people' ? (
          <Card>
            {acceptedFriends.length > 0 ? (
              <AppText variant="label" color="textMuted">
                Amis
              </AppText>
            ) : null}
            {acceptedFriends.map((f) => (
              <ListItem
                key={f.userId}
                title={f.displayName}
                subtitle={`@${f.username}`}
                leading={<Avatar name={f.displayName} uri={f.avatarUrl} size={36} />}
                trailing={<Check checked={recipients.includes(f.userId)} />}
                onPress={() => setRecipients((r) => toggleRecipient(r, f.userId))}
              />
            ))}
            {(groups.data ?? []).map((g) => (
              <View key={g.id}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setExpandedGroup((v) => (v === g.id ? null : g.id))}>
                  <ListItem
                    title={`Membres de ${g.name}`}
                    subtitle="Choisir certains membres"
                    leading={
                      <GroupAvatar name={g.name} color={g.color} uri={g.avatarUrl} size={36} />
                    }
                    chevron
                  />
                </Pressable>
                {expandedGroup === g.id ? (
                  <GroupMembersPicker
                    groupId={g.id}
                    me={me}
                    selected={recipients}
                    onToggle={(id) => setRecipients((r) => toggleRecipient(r, id))}
                  />
                ) : null}
              </View>
            ))}
            {acceptedFriends.length === 0 && (groups.data ?? []).length === 0 ? (
              <AppText color="textMuted">
                Ajoutez des amis ou rejoignez un groupe pour partager votre position.
              </AppText>
            ) : null}
          </Card>
        ) : (
          <Card>
            {(groups.data ?? []).map((g) => (
              <ListItem
                key={g.id}
                title={g.name}
                subtitle={`${g.memberCount} membres`}
                leading={<GroupAvatar name={g.name} color={g.color} uri={g.avatarUrl} size={36} />}
                trailing={<Check checked={groupId === g.id} />}
                onPress={() => setGroupId(g.id)}
              />
            ))}
          </Card>
        )}

        <SectionHeader title="Durée" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {DURATION_OPTIONS.map((option) => {
            const selected = option.value === duration;
            return (
              <Pressable
                key={option.label}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => setDuration(option.value)}
                style={{
                  paddingHorizontal: theme.spacing.md,
                  paddingVertical: theme.spacing.sm,
                  borderRadius: theme.radius.full,
                  borderWidth: 1,
                  borderColor: selected ? theme.colors.primary : theme.colors.border,
                  backgroundColor: selected ? theme.colors.primaryMuted : theme.colors.surface,
                }}>
                <AppText variant="label" color={selected ? 'primary' : 'text'}>
                  {option.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <Button
          icon="liveLocation"
          label={
            target === 'people'
              ? `Partager avec ${recipients.length} personne${recipients.length > 1 ? 's' : ''}`
              : 'Partager avec le groupe'
          }
          disabled={!canStart}
          loading={start.isPending}
          onPress={onStart}
        />
        <AppText variant="caption" color="textMuted">
          Votre position est envoyée au plus toutes les 30 secondes et seulement si vous vous
          déplacez, pour économiser la batterie. Le partage s’arrête automatiquement à la fin de la
          durée choisie.
        </AppText>
      </View>
    </Screen>
  );
}
