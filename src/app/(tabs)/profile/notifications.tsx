import { Switch, View } from 'react-native';

import { AppText, Card, InlineMessage, ListItem, LoadingState, Screen } from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import {
  getEasProjectId,
  NOTIFICATION_TYPE_LABELS,
  useDisabledPushTypes,
  useSetPushEnabled,
} from '@/features/notifications';
import { useTheme } from '@/theme';

export default function NotificationSettingsScreen() {
  const theme = useTheme();
  const disabled = useDisabledPushTypes();
  const setEnabled = useSetPushEnabled();
  const error = getActionErrorMessage(setEnabled.error);

  if (disabled.isPending) return <LoadingState />;

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        <AppText color="textMuted">
          Choisissez les notifications push que vous souhaitez recevoir sur ce téléphone. Toutes
          restent consultables dans le centre de notifications de l’app.
        </AppText>
        {getEasProjectId() === null ? (
          <InlineMessage
            tone="info"
            message="Les notifications push ne sont pas encore activées pour cette version de l’app : vous les retrouvez dans le centre de notifications."
          />
        ) : null}
        {error ? <InlineMessage tone="error" message={error} /> : null}
        <Card>
          {NOTIFICATION_TYPE_LABELS.map(({ type, label }) => {
            const enabled = !(disabled.data ?? []).includes(type);
            return (
              <ListItem
                key={type}
                title={label}
                trailing={
                  <Switch
                    accessibilityLabel={label}
                    value={enabled}
                    onValueChange={(value) => setEnabled.mutate({ type, enabled: value })}
                    trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
                  />
                }
              />
            );
          })}
        </Card>
      </View>
    </Screen>
  );
}
