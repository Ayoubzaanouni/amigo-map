// API publique de la feature « notifications ».
export { NotificationBell } from './components/notification-bell';
export { NOTIFICATION_TYPE_LABELS } from './constants';
export {
  notificationKeys,
  useDisabledPushTypes,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  usePushNotificationsSetup,
  useSetPushEnabled,
  useUnreadCount,
} from './hooks/use-notifications';
export { notificationsRepository } from './repositories/notifications-repository';
export { routeForNotification } from './services/notification-route';
export { getEasProjectId } from './services/push-registration';
export type { AppNotification, NotificationType } from './types';
