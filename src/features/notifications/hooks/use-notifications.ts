import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useCurrentUserId, useSessionStore } from '@/features/auth';

import { notificationsRepository } from '../repositories/notifications-repository';
import { routeForNotification } from '../services/notification-route';
import { registerForPushNotifications } from '../services/push-registration';
import type { NotificationType } from '../types';

export const notificationKeys = {
  all: ['notifications'] as const,
  list: (userId: string) => ['notifications', userId] as const,
  preferences: (userId: string) => ['notifications', userId, 'preferences'] as const,
};

/** Notifications de l'utilisateur, tenues à jour en temps réel. */
export function useNotifications() {
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  useEffect(
    () =>
      notificationsRepository.subscribe(userId, () =>
        queryClient.invalidateQueries({ queryKey: notificationKeys.list(userId) }),
      ),
    [userId, queryClient],
  );
  return useQuery({
    queryKey: notificationKeys.list(userId),
    queryFn: () => notificationsRepository.list(userId),
  });
}

export function useUnreadCount(): number {
  const notifications = useNotifications();
  return (notifications.data ?? []).filter((n) => !n.readAt).length;
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notificationsRepository.markRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationsRepository.markAllRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

export function useDisabledPushTypes() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: notificationKeys.preferences(userId),
    queryFn: () => notificationsRepository.listDisabledPushTypes(userId),
  });
}

export function useSetPushEnabled() {
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, enabled }: { type: NotificationType; enabled: boolean }) =>
      notificationsRepository.setPushEnabled(userId, type, enabled),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notificationKeys.preferences(userId) }),
  });
}

/**
 * Une fois connecté : enregistre l'appareil pour les notifications push et
 * ouvre le bon écran quand l'utilisateur touche une notification.
 * À monter une seule fois, dans la partie connectée de l'app.
 */
export function usePushNotificationsSetup() {
  const userId = useSessionStore((s) => s.session?.userId);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    registerForPushNotifications()
      .then((result) => {
        if (!cancelled && result.status === 'registered') {
          return notificationsRepository.registerDevice(
            result.token,
            Platform.OS === 'ios' ? 'ios' : 'android',
            Constants.expoConfig?.version ?? null,
          );
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      const href = routeForNotification(response?.notification.request.content.data);
      if (href) router.push(href);
    };
    // Notification touchée alors que l'app était fermée.
    void Notifications.getLastNotificationResponseAsync().then(open);
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);
}
