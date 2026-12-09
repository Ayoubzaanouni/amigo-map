import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Avatar, Card, ListItem, SegmentedControl } from '@/components/ui';
import { useSessionStore } from '@/features/auth';
import { useFriendships } from '@/features/friends';
import { GroupAvatar, useGroupMembers, useMyGroups } from '@/features/groups';
import { useTheme } from '@/theme';

import { CheckCircle } from './check-circle';

/**
 * Destinataires d'une sortie ou d'un partage de position :
 * - « people » : amis et/ou certains membres de mes groupes (sélection libre) ;
 * - « group »  : un groupe entier.
 */
export type Audience =
  { mode: 'people'; recipientIds: string[] } | { mode: 'group'; groupId: string | null };

export const emptyAudience: Audience = { mode: 'people', recipientIds: [] };

export function isAudienceEmpty(audience: Audience): boolean {
  return audience.mode === 'people'
    ? audience.recipientIds.length === 0
    : audience.groupId === null;
}

export function toggleId(ids: readonly string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}

function GroupMembersList({
  groupId,
  selected,
  onToggle,
}: {
  groupId: string;
  selected: readonly string[];
  onToggle: (id: string) => void;
}) {
  const me = useSessionStore((s) => s.session?.userId);
  const members = useGroupMembers(groupId);
  return (
    <View style={{ paddingLeft: 12 }}>
      {(members.data ?? [])
        .filter((m) => m.userId !== me)
        .map((m) => (
          <ListItem
            key={m.userId}
            title={m.displayName}
            subtitle={`@${m.username}`}
            leading={<Avatar name={m.displayName} uri={m.avatarUrl} size={32} />}
            trailing={<CheckCircle checked={selected.includes(m.userId)} />}
            onPress={() => onToggle(m.userId)}
          />
        ))}
    </View>
  );
}

export interface AudiencePickerProps {
  value: Audience;
  onChange: (audience: Audience) => void;
  wholeGroupLabel?: string;
}

export function AudiencePicker({
  value,
  onChange,
  wholeGroupLabel = 'Un groupe entier',
}: AudiencePickerProps) {
  const theme = useTheme();
  const friends = useFriendships();
  const groups = useMyGroups();
  const [expanded, setExpanded] = useState<string | null>(null);
  const accepted = (friends.data ?? []).filter((f) => f.status === 'accepted');
  const toggle = (id: string) =>
    value.mode === 'people' &&
    onChange({ mode: 'people', recipientIds: toggleId(value.recipientIds, id) });

  return (
    <View style={{ gap: theme.spacing.sm }}>
      <SegmentedControl
        accessibilityLabel="Destinataires"
        options={[
          { value: 'people', label: 'Des personnes' },
          { value: 'group', label: wholeGroupLabel },
        ]}
        value={value.mode}
        onChange={(mode) =>
          onChange(mode === 'people' ? { mode, recipientIds: [] } : { mode, groupId: null })
        }
      />
      <Card>
        {value.mode === 'people' ? (
          <>
            {accepted.length > 0 ? (
              <AppText variant="label" color="textMuted">
                Amis
              </AppText>
            ) : null}
            {accepted.map((f) => (
              <ListItem
                key={f.userId}
                title={f.displayName}
                subtitle={`@${f.username}`}
                leading={<Avatar name={f.displayName} uri={f.avatarUrl} size={36} />}
                trailing={<CheckCircle checked={value.recipientIds.includes(f.userId)} />}
                onPress={() => toggle(f.userId)}
              />
            ))}
            {(groups.data ?? []).map((g) => (
              <View key={g.id}>
                <ListItem
                  title={`Membres de ${g.name}`}
                  subtitle={expanded === g.id ? 'Touchez pour replier' : 'Choisir certains membres'}
                  leading={
                    <GroupAvatar name={g.name} color={g.color} uri={g.avatarUrl} size={36} />
                  }
                  chevron
                  onPress={() => setExpanded((v) => (v === g.id ? null : g.id))}
                />
                {expanded === g.id ? (
                  <GroupMembersList
                    groupId={g.id}
                    selected={value.recipientIds}
                    onToggle={toggle}
                  />
                ) : null}
              </View>
            ))}
            {accepted.length === 0 && (groups.data ?? []).length === 0 ? (
              <AppText color="textMuted">
                Ajoutez des amis ou rejoignez un groupe pour inviter quelqu’un.
              </AppText>
            ) : null}
          </>
        ) : (groups.data ?? []).length === 0 ? (
          <AppText color="textMuted">Vous ne faites partie d’aucun groupe.</AppText>
        ) : (
          (groups.data ?? []).map((g) => (
            <ListItem
              key={g.id}
              title={g.name}
              subtitle={`${g.memberCount} membres`}
              leading={<GroupAvatar name={g.name} color={g.color} uri={g.avatarUrl} size={36} />}
              trailing={<CheckCircle checked={value.groupId === g.id} />}
              onPress={() => onChange({ mode: 'group', groupId: g.id })}
            />
          ))
        )}
      </Card>
      {value.mode === 'people' && value.recipientIds.length > 0 ? (
        <AppText variant="caption" color="textMuted">
          {value.recipientIds.length} personne{value.recipientIds.length > 1 ? 's' : ''}{' '}
          sélectionnée
          {value.recipientIds.length > 1 ? 's' : ''}
        </AppText>
      ) : null}
    </View>
  );
}
