import { Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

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
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { useOpenConversation } from '@/features/chat';
import {
  formatStatusUntil,
  STATUS_DURATIONS,
  STATUS_PRESETS,
  statusExpiry,
  statusLabel,
  StatusBadge,
  useClearStatus,
  useMyStatus,
  useSetStatus,
  useStatuses,
  type StatusDuration,
} from '@/features/status';
import { useTheme } from '@/theme';

/** Publier son statut (« 🍻 Dispo pour un verre ») et voir celui de ses amis. */
export default function StatusScreen() {
  const theme = useTheme();
  const mine = useMyStatus();
  const statuses = useStatuses();
  const setStatus = useSetStatus();
  const clearStatus = useClearStatus();
  const openChat = useOpenConversation();
  const [emoji, setEmoji] = useState(STATUS_PRESETS[0]!.emoji);
  const [text, setText] = useState(STATUS_PRESETS[0]!.text);
  const [duration, setDuration] = useState<StatusDuration>('tonight');
  const [notifyFriends, setNotifyFriends] = useState(false);
  const error = [setStatus, clearStatus, openChat]
    .map((m) => getActionErrorMessage(m.error))
    .find(Boolean);

  const publish = () =>
    setStatus.mutate({
      emoji,
      text: text.trim() || null,
      expiresAt: statusExpiry(duration).toISOString(),
      notifyFriends,
    });

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Statut' }} />
      <View style={{ gap: theme.spacing.lg }}>
        {mine.data ? (
          <Card>
            <AppText variant="label" color="textMuted">
              Votre statut
            </AppText>
            <AppText variant="heading">{statusLabel(mine.data)}</AppText>
            <AppText color="textMuted">{formatStatusUntil(mine.data.expiresAt)}</AppText>
            <Button
              variant="ghost"
              icon="close"
              label="Effacer mon statut"
              loading={clearStatus.isPending}
              onPress={() => clearStatus.mutate()}
            />
          </Card>
        ) : null}

        <SectionHeader title={mine.data ? 'Changer de statut' : 'Publier un statut'} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {STATUS_PRESETS.map((preset) => {
            const active = preset.emoji === emoji && preset.text === text;
            return (
              <Pressable
                key={preset.emoji}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => {
                  setEmoji(preset.emoji);
                  setText(preset.text);
                }}
                style={{
                  paddingHorizontal: theme.spacing.md,
                  paddingVertical: theme.spacing.sm,
                  borderRadius: theme.radius.full,
                  borderWidth: 1,
                  borderColor: active ? theme.colors.primary : theme.colors.border,
                  backgroundColor: active ? theme.colors.primaryMuted : theme.colors.surface,
                }}>
                <AppText color={active ? 'primary' : 'text'}>{statusLabel(preset)}</AppText>
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <View style={{ width: 72 }}>
            <TextField label="Emoji" value={emoji} onChangeText={setEmoji} maxLength={16} />
          </View>
          <View style={{ flex: 1 }}>
            <TextField
              label="Message (facultatif)"
              value={text}
              onChangeText={setText}
              maxLength={80}
            />
          </View>
        </View>
        <SegmentedControl
          accessibilityLabel="Durée du statut"
          options={STATUS_DURATIONS}
          value={duration}
          onChange={setDuration}
        />
        <Card>
          <ListItem
            title="Prévenir mes amis"
            subtitle="Une notification à vos amis (au plus une toutes les 3 h)."
            trailing={
              <Switch
                accessibilityLabel="Prévenir mes amis"
                value={notifyFriends}
                onValueChange={setNotifyFriends}
                trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
              />
            }
          />
        </Card>
        {error ? <InlineMessage tone="error" message={error} /> : null}
        {setStatus.isSuccess && setStatus.data > 0 ? (
          <InlineMessage
            tone="success"
            message={`${setStatus.data} ami${setStatus.data > 1 ? 's' : ''} prévenu${setStatus.data > 1 ? 's' : ''}.`}
          />
        ) : null}
        <Button
          label="Publier"
          disabled={!emoji.trim()}
          loading={setStatus.isPending}
          onPress={publish}
        />
        <AppText variant="caption" color="textMuted" align="center">
          Visible par vos amis et les membres de vos groupes jusqu’à la fin choisie. Votre position
          n’est pas partagée.
        </AppText>

        <SectionHeader title="Statuts de vos amis" />
        {statuses.isPending ? (
          <LoadingState />
        ) : (statuses.data ?? []).length === 0 ? (
          <AppText color="textMuted">Aucun ami n’a de statut en ce moment.</AppText>
        ) : (
          <Card>
            {(statuses.data ?? []).map((s) => (
              <ListItem
                key={s.userId}
                title={s.displayName}
                subtitle={`${statusLabel(s)} · ${formatStatusUntil(s.expiresAt)}`}
                leading={
                  <View>
                    <Avatar name={s.displayName} uri={s.avatarUrl} size={40} />
                    <View style={{ position: 'absolute', right: -4, bottom: -4 }}>
                      <StatusBadge emoji={s.emoji} />
                    </View>
                  </View>
                }
                onPress={() => openChat.mutate({ userId: s.userId })}
                accessibilityHint="Ouvre une discussion privée"
              />
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}
