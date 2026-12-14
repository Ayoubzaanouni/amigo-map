import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { unwrap } from '@/lib/supabase/unwrap';

import type { AppNotification, NotificationType } from '../types';

export interface NotificationsRepository {
  list(userId: string): Promise<AppNotification[]>;
  markRead(id: string): Promise<void>;
  markAllRead(): Promise<void>;
  /** Types dont l'envoi push est désactivé (les autres sont actifs par défaut). */
  listDisabledPushTypes(userId: string): Promise<NotificationType[]>;
  setPushEnabled(userId: string, type: NotificationType, enabled: boolean): Promise<void>;
  registerDevice(
    token: string,
    platform: 'ios' | 'android',
    appVersion: string | null,
  ): Promise<void>;
  unregisterDevice(token: string): Promise<void>;
  /** Temps réel ; `type` vaut null pour une mise à jour (lecture, suppression). */
  subscribe(userId: string, onChange: (change: { type: string | null }) => void): () => void;
}

export function createNotificationsRepository(
  getClient: () => AppSupabaseClient,
): NotificationsRepository {
  return {
    async list(userId) {
      const rows = await unwrap(() =>
        getClient()
          .from('notifications')
          .select('id, type, title, body, data, read_at, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(100),
      );
      return (rows ?? []).map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        body: r.body,
        data: (r.data ?? {}) as Record<string, unknown>,
        readAt: r.read_at,
        createdAt: r.created_at,
      }));
    },

    async markRead(id) {
      await unwrap(() =>
        getClient()
          .from('notifications')
          .update({ read_at: new Date().toISOString() })
          .eq('id', id),
      );
    },

    async markAllRead() {
      await unwrap(() => getClient().rpc('mark_all_notifications_read'));
    },

    async listDisabledPushTypes(userId) {
      const rows = await unwrap(() =>
        getClient()
          .from('notification_preferences')
          .select('type')
          .eq('user_id', userId)
          .eq('push_enabled', false),
      );
      return (rows ?? []).map((r) => r.type);
    },

    async setPushEnabled(userId, type, enabled) {
      await unwrap(() =>
        getClient()
          .from('notification_preferences')
          .upsert({ user_id: userId, type, push_enabled: enabled }, { onConflict: 'user_id,type' }),
      );
    },

    async registerDevice(token, platform, appVersion) {
      await unwrap(() =>
        getClient().rpc('register_device', {
          p_token: token,
          p_platform: platform,
          p_app_version: appVersion ?? undefined,
        }),
      );
    },

    async unregisterDevice(token) {
      await unwrap(() => getClient().rpc('unregister_device', { p_token: token }));
    },

    subscribe(userId, onChange) {
      const channel = getClient()
        .channel(`notifications-${userId}-${Date.now()}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
          (payload) => {
            const row = payload.eventType === 'INSERT' ? (payload.new as { type?: string }) : null;
            onChange({ type: row?.type ?? null });
          },
        )
        .subscribe();
      return () => {
        void getClient().removeChannel(channel);
      };
    },
  };
}

export const notificationsRepository: NotificationsRepository =
  createNotificationsRepository(getSupabase);
