import { Stack } from 'expo-router';
import { View } from 'react-native';

import {
  AppText,
  Avatar,
  Button,
  Card,
  InlineMessage,
  ListItem,
  LoadingState,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { useFriendships } from '@/features/friends';
import {
  MAX_EMERGENCY_CONTACTS,
  useAddEmergencyContact,
  useEmergencyContacts,
  useLeaveEmergencyContacts,
  useRemoveEmergencyContact,
} from '@/features/safety';
import { useTheme } from '@/theme';
import { confirm } from '@/utils/confirm';

/** Contacts d'urgence : qui prévenir en cas d'alerte SOS. */
export default function SafetyScreen() {
  const theme = useTheme();
  const contacts = useEmergencyContacts();
  const friends = useFriendships();
  const add = useAddEmergencyContact();
  const remove = useRemoveEmergencyContact();
  const leave = useLeaveEmergencyContacts();
  const error =
    getActionErrorMessage(add.error) ??
    getActionErrorMessage(remove.error) ??
    getActionErrorMessage(leave.error);

  if (contacts.isPending || friends.isPending) return <LoadingState />;
  const mine = (contacts.data ?? []).filter((c) => c.direction === 'mine');
  const of = (contacts.data ?? []).filter((c) => c.direction === 'of');
  const candidates = (friends.data ?? []).filter(
    (f) => f.status === 'accepted' && !mine.some((c) => c.userId === f.userId),
  );

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Contacts d’urgence', headerShown: true }} />
      <View style={{ gap: theme.spacing.lg }}>
        <AppText color="textMuted">
          En cas d’alerte SOS, ces personnes reçoivent une notification prioritaire avec votre
          position, puis votre position en direct pendant 1 h. Elles sont prévenues quand vous les
          ajoutez.
        </AppText>
        {error ? <InlineMessage tone="error" message={error} /> : null}

        <SectionHeader title={`Mes contacts (${mine.length}/${MAX_EMERGENCY_CONTACTS})`} />
        {mine.length === 0 ? (
          <AppText color="textMuted">Aucun contact pour l’instant.</AppText>
        ) : (
          <Card>
            {mine.map((c) => (
              <ListItem
                key={c.userId}
                title={c.displayName}
                subtitle={`@${c.username}`}
                leading={<Avatar name={c.displayName} uri={c.avatarUrl} size={36} />}
                trailing={
                  <Button
                    variant="ghost"
                    label="Retirer"
                    fullWidth={false}
                    onPress={() => remove.mutate(c.userId)}
                  />
                }
              />
            ))}
          </Card>
        )}

        {mine.length < MAX_EMERGENCY_CONTACTS && candidates.length > 0 ? (
          <>
            <SectionHeader title="Ajouter un ami" />
            <Card>
              {candidates.map((f) => (
                <ListItem
                  key={f.userId}
                  title={f.displayName}
                  subtitle={`@${f.username}`}
                  leading={<Avatar name={f.displayName} uri={f.avatarUrl} size={36} />}
                  trailing={
                    <Button
                      variant="secondary"
                      icon="add"
                      label="Ajouter"
                      fullWidth={false}
                      loading={add.isPending && add.variables === f.userId}
                      onPress={() => add.mutate(f.userId)}
                    />
                  }
                />
              ))}
            </Card>
          </>
        ) : null}

        {of.length > 0 ? (
          <>
            <SectionHeader title="Vous êtes le contact d’urgence de" />
            <Card>
              {of.map((c) => (
                <ListItem
                  key={c.userId}
                  title={c.displayName}
                  subtitle={`@${c.username}`}
                  leading={<Avatar name={c.displayName} uri={c.avatarUrl} size={36} />}
                  trailing={
                    <Button
                      variant="ghost"
                      label="Me retirer"
                      fullWidth={false}
                      onPress={async () => {
                        if (
                          await confirm({
                            title: 'Ne plus être contact d’urgence ?',
                            message: `Vous ne recevrez plus les alertes SOS de ${c.displayName}.`,
                            confirmLabel: 'Me retirer',
                            destructive: true,
                          })
                        ) {
                          leave.mutate(c.userId);
                        }
                      }}
                    />
                  }
                />
              ))}
            </Card>
          </>
        ) : null}
      </View>
    </Screen>
  );
}
