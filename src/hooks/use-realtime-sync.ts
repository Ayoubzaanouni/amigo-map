import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useCurrentUserId } from '@/features/auth';
import { chatKeys, chatRepository } from '@/features/chat';
import { liveKeys, liveLocationRepository } from '@/features/live-location';
import { notificationKeys, notificationsRepository } from '@/features/notifications';
import { tripKeys } from '@/features/trips';
import { queryRootsForNotification } from '@/services/notification-refresh';

/**
 * Temps réel de toute l'app, ouvert UNE seule fois (layout des onglets) :
 *  - notifications : liste à jour + rafraîchissement ciblé des écrans concernés ;
 *  - messages : liste des conversations et conversation concernée ;
 *  - positions en direct : carte et distance restante des trajets.
 * Avant, chaque écran ouvrait ses propres canaux (jusqu'à 4 pour le chat).
 */
export function useRealtimeSync() {
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();

  useEffect(
    () =>
      notificationsRepository.subscribe(userId, ({ type }) => {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.list(userId) });
        for (const queryKey of queryRootsForNotification(type)) {
          void queryClient.invalidateQueries({ queryKey });
        }
      }),
    [userId, queryClient],
  );

  useEffect(
    () =>
      chatRepository.subscribe((conversationId) => {
        void queryClient.invalidateQueries({ queryKey: chatKeys.conversations() });
        void queryClient.invalidateQueries({ queryKey: chatKeys.messages(conversationId) });
      }),
    [queryClient],
  );

  useEffect(
    () =>
      liveLocationRepository.subscribe(() => {
        void queryClient.invalidateQueries({ queryKey: liveKeys.positions() });
        void queryClient.invalidateQueries({ queryKey: tripKeys.all });
      }),
    [queryClient],
  );
}
