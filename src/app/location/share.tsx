import { router } from 'expo-router';
import { useState } from 'react';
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
  SegmentedControl,
} from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { useFriendships } from '@/features/friends';
import { GroupAvatar, useMyGroups } from '@/features/groups';
import {
  useAddGrant,
  useLocationGrants,
  type GrantTarget,
  type LocationPrecision,
} from '@/features/locations';
import { useTheme } from '@/theme';

export default function ShareLocationScreen() {
  const theme = useTheme();
  const [precision, setPrecision] = useState<LocationPrecision>('city');
  const friends = useFriendships();
  const groups = useMyGroups();
  const grants = useLocationGrants();
  const addGrant = useAddGrant();
  const error = getActionErrorMessage(addGrant.error);

  const grantedUsers = new Set((grants.data ?? []).map((g) => g.granteeUserId).filter(Boolean));
  const grantedGroups = new Set((grants.data ?? []).map((g) => g.granteeGroupId).filter(Boolean));
  const add = (target: GrantTarget) =>
    addGrant.mutate({ target, precision }, { onSuccess: () => router.back() });

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        <View style={{ gap: theme.spacing.sm }}>
          <AppText variant="label" color="textMuted">
            Niveau de précision partagé
          </AppText>
          <SegmentedControl
            accessibilityLabel="Niveau de précision"
            options={[
              { value: 'city', label: 'Ville uniquement' },
              { value: 'precise', label: 'Adresse précise' },
            ]}
            value={precision}
            onChange={setPrecision}
          />
          <AppText variant="caption" color="textMuted">
            {precision === 'city'
              ? 'Seul le centre de votre ville est partagé, jamais votre adresse.'
              : 'Votre adresse et vos coordonnées exactes seront visibles. À réserver à vos proches.'}
          </AppText>
        </View>
        {error ? <InlineMessage tone="error" message={error} /> : null}

        <SectionHeader title="Un groupe" />
        <Card>
          {(groups.data ?? []).filter((g) => !grantedGroups.has(g.id)).length === 0 ? (
            <AppText color="textMuted">Aucun groupe disponible.</AppText>
          ) : (
            (groups.data ?? [])
              .filter((g) => !grantedGroups.has(g.id))
              .map((g) => (
                <ListItem
                  key={g.id}
                  title={g.name}
                  subtitle={`${g.memberCount} membres`}
                  leading={
                    <GroupAvatar name={g.name} color={g.color} uri={g.avatarUrl} size={40} />
                  }
                  trailing={
                    <Button
                      label="Partager"
                      fullWidth={false}
                      loading={addGrant.isPending}
                      onPress={() => add({ groupId: g.id })}
                    />
                  }
                />
              ))
          )}
        </Card>

        <SectionHeader title="Un ami" />
        <Card>
          {(friends.data ?? []).filter(
            (f) => f.status === 'accepted' && !grantedUsers.has(f.userId),
          ).length === 0 ? (
            <AppText color="textMuted">
              Aucun ami disponible. Ajoutez des amis depuis l’onglet Groupes.
            </AppText>
          ) : (
            (friends.data ?? [])
              .filter((f) => f.status === 'accepted' && !grantedUsers.has(f.userId))
              .map((f) => (
                <ListItem
                  key={f.userId}
                  title={f.displayName}
                  subtitle={`@${f.username}`}
                  leading={<Avatar name={f.displayName} uri={f.avatarUrl} size={40} />}
                  trailing={
                    <Button
                      label="Partager"
                      fullWidth={false}
                      loading={addGrant.isPending}
                      onPress={() => add({ userId: f.userId })}
                    />
                  }
                />
              ))
          )}
        </Card>
      </View>
    </Screen>
  );
}
