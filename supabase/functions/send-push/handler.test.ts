import { assertEquals } from '@std/assert';

import {
  createSendPushHandler,
  type ExpoPushMessage,
  safeEqual,
  type SendPushDeps,
} from './handler.ts';

const notification = {
  id: 'n1',
  user_id: 'u1',
  type: 'event_invitation',
  title: 'Nouvelle sortie',
  body: 'Alice vous invite',
  data: { eventId: 'e1' },
};

function setup(overrides: Partial<SendPushDeps> = {}) {
  const sent: ExpoPushMessage[][] = [];
  const removed: string[][] = [];
  const deps: SendPushDeps = {
    secret: 's3cret',
    getNotification: () => Promise.resolve(notification),
    isPushEnabled: () => Promise.resolve(true),
    getDeviceTokens: () => Promise.resolve(['ExponentPushToken[a]', 'ExponentPushToken[b]']),
    sendToExpo: (messages) => {
      sent.push(messages);
      return Promise.resolve([
        { status: 'ok' },
        { status: 'error', details: { error: 'DeviceNotRegistered' } },
      ]);
    },
    removeTokens: (tokens) => {
      removed.push(tokens);
      return Promise.resolve();
    },
    ...overrides,
  };
  return { handler: createSendPushHandler(deps), sent, removed };
}

const post = (secret: string | null, body: unknown = { notification_id: 'n1' }) =>
  new Request('http://localhost/send-push', {
    method: 'POST',
    headers: secret ? { Authorization: `Bearer ${secret}` } : {},
    body: JSON.stringify(body),
  });

Deno.test('comparaison de secret', () => {
  assertEquals(safeEqual('abc', 'abc'), true);
  assertEquals(safeEqual('abc', 'abd'), false);
  assertEquals(safeEqual('abc', 'abcd'), false);
});

Deno.test('refuse un appel sans le secret partagé', async () => {
  const { handler, sent } = setup();
  assertEquals((await handler(post(null))).status, 401);
  assertEquals((await handler(post('mauvais'))).status, 401);
  assertEquals(sent.length, 0);
});

Deno.test('envoie à tous les appareils et oublie les jetons invalides', async () => {
  const { handler, sent, removed } = setup();
  const res = await handler(post('s3cret'));
  assertEquals(await res.json(), { sent: 1, removed: 1 });
  assertEquals(sent[0]?.length, 2);
  assertEquals(sent[0]?.[0]?.data, {
    eventId: 'e1',
    notificationId: 'n1',
    type: 'event_invitation',
  });
  assertEquals(removed, [['ExponentPushToken[b]']]);
});

Deno.test('respecte les préférences de l’utilisateur', async () => {
  const { handler, sent } = setup({ isPushEnabled: () => Promise.resolve(false) });
  assertEquals(await (await handler(post('s3cret'))).json(), {
    sent: 0,
    reason: 'disabled_by_user',
  });
  assertEquals(sent.length, 0);
});

Deno.test('les alertes SOS ignorent les préférences et partent en priorité haute', async () => {
  const { handler, sent } = setup({
    isPushEnabled: () => Promise.resolve(false),
    getNotification: () =>
      Promise.resolve({
        id: 'n2',
        user_id: 'u1',
        type: 'sos',
        title: 'SOS',
        body: 'Alice a besoin d’aide',
        data: { sosId: 's1' },
      }),
  });
  await handler(post('s3cret'));
  assertEquals(sent[0]?.[0]?.priority, 'high');
  assertEquals(sent[0]?.[0]?.channelId, 'sos');
});

Deno.test('ne fait rien sans appareil enregistré', async () => {
  const { handler } = setup({ getDeviceTokens: () => Promise.resolve([]) });
  assertEquals((await (await handler(post('s3cret'))).json()).reason, 'no_device');
});
