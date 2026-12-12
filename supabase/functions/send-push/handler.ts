import { bearerToken, errorResponse, json } from '../_shared/http.ts';

export interface PushNotificationRow {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
}

export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  sound: 'default';
  channelId: 'default' | 'sos';
  priority: 'default' | 'high';
}

/**
 * Alertes urgentes : toujours envoyées (impossible de les désactiver), en
 * priorité haute et sur le canal Android « sos » (importance maximale).
 */
export const URGENT_TYPES: ReadonlySet<string> = new Set(['sos']);

export interface ExpoPushTicket {
  status: 'ok' | 'error';
  details?: { error?: string };
}

export interface SendPushDeps {
  secret: string;
  getNotification(id: string): Promise<PushNotificationRow | null>;
  /** false si l'utilisateur a désactivé ce type de notification push. */
  isPushEnabled(userId: string, type: string): Promise<boolean>;
  getDeviceTokens(userId: string): Promise<string[]>;
  sendToExpo(messages: ExpoPushMessage[]): Promise<ExpoPushTicket[]>;
  removeTokens(tokens: string[]): Promise<void>;
}

/** Comparaison en temps constant (évite de deviner le secret par mesure du temps). */
export function safeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) {
    diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Envoi d'une notification push. Appelée uniquement par la base de données
 * (trigger + pg_net) avec un secret partagé ; jamais par l'application.
 */
export function createSendPushHandler(deps: SendPushDeps) {
  return async (req: Request): Promise<Response> => {
    if (req.method !== 'POST') {
      return errorResponse('method_not_allowed', 405);
    }
    const token = bearerToken(req.headers.get('Authorization'));
    if (!token || !deps.secret || !safeEqual(token, deps.secret)) {
      return errorResponse('unauthorized', 401);
    }
    const body = await req.json().catch(() => null);
    const id = typeof body?.notification_id === 'string' ? body.notification_id : null;
    if (!id) {
      return json({ error: 'invalid_request' }, 400);
    }

    const notification = await deps.getNotification(id);
    if (!notification) {
      return json({ sent: 0, reason: 'not_found' });
    }
    const urgent = URGENT_TYPES.has(notification.type);
    if (!urgent && !(await deps.isPushEnabled(notification.user_id, notification.type))) {
      return json({ sent: 0, reason: 'disabled_by_user' });
    }
    const tokens = await deps.getDeviceTokens(notification.user_id);
    if (tokens.length === 0) {
      return json({ sent: 0, reason: 'no_device' });
    }

    const messages: ExpoPushMessage[] = tokens.map((to) => ({
      to,
      title: notification.title,
      body: notification.body,
      data: { ...notification.data, notificationId: notification.id, type: notification.type },
      sound: 'default',
      channelId: urgent ? 'sos' : 'default',
      priority: urgent ? 'high' : 'default',
    }));
    const tickets = await deps.sendToExpo(messages);
    // Jetons d'appareils désinstallés : on les oublie.
    const invalid = tickets
      .map((
        ticket,
        index,
      ) => (ticket.details?.error === 'DeviceNotRegistered' ? tokens[index] : null))
      .filter((t): t is string => t !== null);
    if (invalid.length > 0) {
      await deps.removeTokens(invalid);
    }
    return json({ sent: tickets.filter((t) => t.status === 'ok').length, removed: invalid.length });
  };
}
