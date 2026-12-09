import '@supabase/functions-js/edge-runtime.d.ts';

import { createAdminClient } from '../_shared/supabase.ts';
import { createSendPushHandler, type ExpoPushTicket } from './handler.ts';

const admin = createAdminClient();
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

Deno.serve(
  createSendPushHandler({
    secret: Deno.env.get('PUSH_WEBHOOK_SECRET') ?? '',
    async getNotification(id) {
      const { data } = await admin
        .from('notifications')
        .select('id, user_id, type, title, body, data')
        .eq('id', id)
        .maybeSingle();
      return data;
    },
    async isPushEnabled(userId, type) {
      const { data } = await admin
        .from('notification_preferences')
        .select('push_enabled')
        .eq('user_id', userId)
        .eq('type', type)
        .maybeSingle();
      return data?.push_enabled ?? true;
    },
    async getDeviceTokens(userId) {
      const { data } = await admin.from('devices').select('expo_push_token').eq('user_id', userId);
      return (data ?? []).map((d) => d.expo_push_token as string);
    },
    async sendToExpo(messages) {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      // Jeton facultatif : renforce la sécurité des envois (« Enhanced Security for Push »).
      const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }
      const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(messages),
      });
      const payload = (await response.json()) as { data?: ExpoPushTicket[] };
      return payload.data ?? [];
    },
    async removeTokens(tokens) {
      await admin.from('devices').delete().in('expo_push_token', tokens);
    },
  }),
);
