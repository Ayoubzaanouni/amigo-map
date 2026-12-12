import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  AppText,
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  InlineMessage,
  LoadingState,
  Screen,
  TextField,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { getActionErrorMessage, useCurrentUserId } from '@/features/auth';
import {
  itemActions,
  sortItems,
  useAddEventItem,
  useClaimEventItem,
  useDeleteEventItem,
  useEventItems,
  useSetEventItemDone,
  type EventItem,
} from '@/features/event-items';
import { useEvent } from '@/features/events';
import { useTheme } from '@/theme';

/** Liste partagée « Qui ramène quoi ? » d'une sortie. */
export default function EventItemsScreen() {
  const theme = useTheme();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const me = useCurrentUserId();
  const event = useEvent(eventId);
  const items = useEventItems(eventId, { live: true });
  const add = useAddEventItem(eventId);
  const claim = useClaimEventItem(eventId);
  const setDone = useSetEventItemDone(eventId);
  const remove = useDeleteEventItem(eventId);
  const [label, setLabel] = useState('');
  const error = [add, claim, setDone, remove]
    .map((m) => getActionErrorMessage(m.error))
    .find(Boolean);

  const isOrganizer = event.data?.myStatus === 'organizer';
  const readOnly = event.data?.cancelled ?? false;

  if (items.isPending) return <LoadingState />;
  if (items.isError) {
    return (
      <ErrorState message={toAppError(items.error).userMessage} onRetry={() => items.refetch()} />
    );
  }

  const submit = (assignToMe: boolean) => {
    if (!label.trim()) return;
    add.mutate({ label, assignToMe }, { onSuccess: () => setLabel('') });
  };

  const sorted = sortItems(items.data);

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        {!readOnly ? (
          <View style={{ gap: theme.spacing.sm }}>
            <TextField
              label="Ajouter un élément"
              placeholder="Boissons, chips, enceinte…"
              value={label}
              onChangeText={setLabel}
              maxLength={100}
              returnKeyType="done"
              onSubmitEditing={() => submit(false)}
            />
            <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Button
                  variant="secondary"
                  icon="add"
                  label="Ajouter"
                  disabled={!label.trim()}
                  loading={add.isPending && add.variables?.assignToMe === false}
                  onPress={() => submit(false)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  icon="check"
                  label="Je le ramène"
                  disabled={!label.trim()}
                  loading={add.isPending && add.variables?.assignToMe === true}
                  onPress={() => submit(true)}
                />
              </View>
            </View>
          </View>
        ) : (
          <InlineMessage tone="info" message="Sortie annulée : la liste n’est plus modifiable." />
        )}
        {error ? <InlineMessage tone="error" message={error} /> : null}

        {sorted.length === 0 ? (
          <EmptyState
            icon="celebration"
            title="Rien pour l’instant"
            description="Ajoutez ce qu’il faut apporter : chacun pourra dire ce qu’il ramène."
          />
        ) : (
          <Card>
            {sorted.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                actions={itemActions(item, me, isOrganizer)}
                readOnly={readOnly}
                onClaim={(value) => claim.mutate({ itemId: item.id, claim: value })}
                onToggleDone={() => setDone.mutate({ itemId: item.id, done: !item.done })}
                onDelete={() => remove.mutate(item.id)}
              />
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}

function ItemRow({
  item,
  actions,
  readOnly,
  onClaim,
  onToggleDone,
  onDelete,
}: {
  item: EventItem;
  actions: ReturnType<typeof itemActions>;
  readOnly: boolean;
  onClaim: (claim: boolean) => void;
  onToggleDone: () => void;
  onDelete: () => void;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        paddingVertical: theme.spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
      }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={item.label}
        accessibilityState={{ checked: item.done, disabled: readOnly }}
        disabled={readOnly}
        onPress={onToggleDone}
        style={{
          width: 26,
          height: 26,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: theme.colors.primary,
          backgroundColor: item.done ? theme.colors.primary : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {item.done ? <Icon name="check" size={16} color="onPrimary" /> : null}
      </Pressable>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText
          style={{
            textDecorationLine: item.done ? 'line-through' : 'none',
            opacity: item.done ? 0.6 : 1,
          }}>
          {item.label}
        </AppText>
        {item.assignedName ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Avatar name={item.assignedName} uri={item.assignedAvatarUrl} size={18} />
            <AppText variant="caption" color="textMuted">
              {actions.canRelease ? 'Vous' : item.assignedName}
            </AppText>
          </View>
        ) : (
          <AppText variant="caption" color="warning">
            Personne pour l’instant
          </AppText>
        )}
      </View>
      {!readOnly && actions.canClaim ? (
        <Button
          variant="ghost"
          label="Je m’en charge"
          fullWidth={false}
          onPress={() => onClaim(true)}
        />
      ) : null}
      {!readOnly && actions.canRelease ? (
        <Button
          variant="ghost"
          label="Me désister"
          fullWidth={false}
          onPress={() => onClaim(false)}
        />
      ) : null}
      {!readOnly && actions.canDelete ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Supprimer ${item.label}`}
          onPress={onDelete}
          style={{ padding: theme.spacing.xs }}>
          <Icon name="delete" size={20} color="textMuted" />
        </Pressable>
      ) : null}
    </View>
  );
}
