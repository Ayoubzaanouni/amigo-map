import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  ListItem,
  LoadingState,
  Screen,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { formatElapsed } from '@/features/locations';
import {
  routeForNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  type AppNotification,
} from '@/features/notifications';
import { useTheme } from '@/theme';

export default function NotificationsScreen() {
  const theme = useTheme();
  const notifications = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const hasUnread = (notifications.data ?? []).some((n) => !n.readAt);

  const open = (n: AppNotification) => {
    if (!n.readAt) markRead.mutate(n.id);
    const href = routeForNotification(n.data);
    if (href) router.push(href);
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen
        options={{
          title: 'Notifications',
          headerShown: true,
          headerRight: hasUnread
            ? () => (
                <Button
                  variant="ghost"
                  label="Tout lire"
                  fullWidth={false}
                  onPress={() => markAll.mutate()}
                />
              )
            : undefined,
        }}
      />
      {notifications.isPending ? (
        <LoadingState />
      ) : notifications.isError ? (
        <ErrorState
          message={toAppError(notifications.error).userMessage}
          onRetry={() => notifications.refetch()}
        />
      ) : notifications.data.length === 0 ? (
        <EmptyState
          icon="notifications"
          title="Aucune notification"
          description="Invitations, réponses à vos sorties, rappels et messages apparaîtront ici."
        />
      ) : (
        <Card>
          {notifications.data.map((n) => (
            <View key={n.id} style={{ opacity: n.readAt ? 0.6 : 1 }}>
              <ListItem
                title={n.title}
                subtitle={`${n.body} · ${formatElapsed(n.createdAt)}`}
                leading={
                  <Icon
                    name={n.readAt ? 'notifications' : 'info'}
                    color={n.readAt ? 'textMuted' : 'primary'}
                  />
                }
                chevron={routeForNotification(n.data) !== null}
                onPress={() => open(n)}
              />
            </View>
          ))}
        </Card>
      )}
      <View style={{ height: theme.spacing.lg }} />
    </Screen>
  );
}
