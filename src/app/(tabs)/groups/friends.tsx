import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  ActionSheet,
  AppText,
  Avatar,
  Button,
  Card,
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
  PersonSearch,
  useFriendships,
  useRemoveFriendship,
  useRespondFriendRequest,
  useSendFriendRequest,
  type Friendship,
} from '@/features/friends';
import { InviteSheet } from '@/features/invites';
import { ReportSheet, useModerationActions, type ModerationTarget } from '@/features/moderation';
import { statusLabel, useStatuses } from '@/features/status';
import { useTheme } from '@/theme';
import { confirm } from '@/utils/confirm';

export default function FriendsScreen() {
  const theme = useTheme();
  const friendships = useFriendships();
  const statuses = useStatuses();
  const send = useSendFriendRequest();
  const respond = useRespondFriendRequest();
  const remove = useRemoveFriendship();
  const errorMessage = [send, respond, remove]
    .map((m) => getActionErrorMessage(m.error))
    .find(Boolean);
  const [qrVisible, setQrVisible] = useState(false);
  const [optionsFor, setOptionsFor] = useState<Friendship | null>(null);
  const [reportTarget, setReportTarget] = useState<ModerationTarget | null>(null);
  const moderation = useModerationActions(setReportTarget);

  const all = friendships.data ?? [];
  const incoming = all.filter((f) => f.direction === 'incoming');
  const outgoing = all.filter((f) => f.direction === 'outgoing');
  const friends = all.filter((f) => f.direction === 'mutual');
  const knownIds = all.map((f) => f.userId);

  const person = (f: Friendship, trailing: React.ReactNode) => (
    <ListItem
      key={f.userId}
      title={f.displayName}
      subtitle={(() => {
        const status = statuses.data?.find((st) => st.userId === f.userId);
        return status ? `@${f.username} · ${statusLabel(status)}` : `@${f.username}`;
      })()}
      leading={<Avatar name={f.displayName} uri={f.avatarUrl} size={40} />}
      trailing={trailing}
    />
  );

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        {errorMessage ? <InlineMessage tone="error" message={errorMessage} /> : null}
        {send.data === 'pending' ? (
          <InlineMessage tone="success" message="Demande envoyée." />
        ) : null}
        {send.data === 'accepted' ? (
          <InlineMessage tone="success" message="Vous êtes maintenant amis." />
        ) : null}

        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Button icon="personAdd" label="Mon QR code ami" onPress={() => setQrVisible(true)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              variant="secondary"
              icon="camera"
              label="Scanner"
              onPress={() => router.push('/scan')}
            />
          </View>
        </View>

        <SectionHeader title="Ajouter par pseudo" />
        <PersonSearch
          excludeUserIds={knownIds}
          renderAction={(p) => (
            <Button
              label="Ajouter"
              fullWidth={false}
              loading={send.isPending && send.variables === p.userId}
              onPress={() => send.mutate(p.userId)}
            />
          )}
        />

        {friendships.isPending ? (
          <LoadingState />
        ) : friendships.isError ? (
          <ErrorState
            message={toAppError(friendships.error).userMessage}
            onRetry={() => friendships.refetch()}
          />
        ) : (
          <>
            {incoming.length > 0 ? (
              <>
                <SectionHeader title={`Demandes reçues (${incoming.length})`} />
                <Card>
                  {incoming.map((f) =>
                    person(
                      f,
                      <View style={{ flexDirection: 'row', gap: theme.spacing.xs }}>
                        <Button
                          variant="ghost"
                          label="Refuser"
                          fullWidth={false}
                          onPress={() => respond.mutate({ userId: f.userId, accept: false })}
                        />
                        <Button
                          label="Accepter"
                          fullWidth={false}
                          onPress={() => respond.mutate({ userId: f.userId, accept: true })}
                        />
                      </View>,
                    ),
                  )}
                </Card>
              </>
            ) : null}

            <SectionHeader title={`Amis (${friends.length})`} />
            {friends.length === 0 ? (
              <AppText color="textMuted">
                Ajoutez vos amis grâce à leur pseudo. Être amis ne partage pas votre localisation.
              </AppText>
            ) : (
              <Card>
                {friends.map((f) =>
                  person(
                    f,
                    <Button
                      variant="ghost"
                      icon="more"
                      label="Options"
                      fullWidth={false}
                      onPress={() => setOptionsFor(f)}
                    />,
                  ),
                )}
              </Card>
            )}

            {outgoing.length > 0 ? (
              <>
                <SectionHeader title="Demandes envoyées" />
                <Card>
                  {outgoing.map((f) =>
                    person(
                      f,
                      <Button
                        variant="ghost"
                        label="Annuler"
                        fullWidth={false}
                        onPress={() => remove.mutate(f.userId)}
                      />,
                    ),
                  )}
                </Card>
              </>
            ) : null}
          </>
        )}
      </View>
      <ActionSheet
        visible={optionsFor !== null}
        title={optionsFor?.displayName}
        onClose={() => setOptionsFor(null)}
        actions={
          optionsFor
            ? [
                {
                  label: 'Retirer de mes amis',
                  onPress: async () => {
                    if (
                      await confirm({
                        title: `Retirer ${optionsFor.displayName} de vos amis ?`,
                        confirmLabel: 'Retirer',
                        destructive: true,
                      })
                    ) {
                      remove.mutate(optionsFor.userId);
                    }
                  },
                },
                ...moderation.actionsFor({
                  userId: optionsFor.userId,
                  displayName: optionsFor.displayName,
                }),
              ]
            : []
        }
      />
      <ReportSheet target={reportTarget} onClose={() => setReportTarget(null)} />
      <InviteSheet visible={qrVisible} onClose={() => setQrVisible(false)} kind="friend" />
    </Screen>
  );
}
