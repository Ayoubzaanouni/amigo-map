import { assertEquals } from '@std/assert';

import {
  createDeleteAccountHandler,
  DELETE_CONFIRMATION,
  type DeleteAccountDeps,
} from './handler.ts';

function setup(overrides: Partial<DeleteAccountDeps> = {}) {
  const calls = { removed: [] as [string, string[]][], deleted: [] as string[] };
  const deps: DeleteAccountDeps = {
    getUserId: (token) => Promise.resolve(token === 'valid' ? 'user-1' : null),
    isLocked: () => Promise.resolve(false),
    buckets: ['avatars'],
    listUserFiles: (_bucket, userId) => Promise.resolve([`${userId}/a.jpg`]),
    removeFiles: (bucket, paths) => {
      calls.removed.push([bucket, paths]);
      return Promise.resolve();
    },
    deleteUser: (userId) => {
      calls.deleted.push(userId);
      return Promise.resolve();
    },
    ...overrides,
  };
  return { handler: createDeleteAccountHandler(deps), calls };
}

function request(body: unknown, token: string | null = 'valid', method = 'POST') {
  return new Request('http://localhost/delete-account', {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
}

Deno.test('refuse une méthode autre que POST', async () => {
  const { handler } = setup();
  assertEquals((await handler(request(null, 'valid', 'GET'))).status, 405);
});

Deno.test('refuse un appel sans jeton valide', async () => {
  const { handler, calls } = setup();
  assertEquals((await handler(request({ confirmation: DELETE_CONFIRMATION }, null))).status, 401);
  assertEquals(
    (await handler(request({ confirmation: DELETE_CONFIRMATION }, 'forged'))).status,
    401,
  );
  assertEquals(calls.deleted, []);
});

Deno.test('exige la phrase de confirmation', async () => {
  const { handler, calls } = setup();
  const res = await handler(request({ confirmation: 'oui' }));
  assertEquals(res.status, 400);
  assertEquals(await res.json(), { error: 'confirmation_required' });
  assertEquals(calls.deleted, []);
});

Deno.test("supprime les fichiers puis l'utilisateur authentifié", async () => {
  const { handler, calls } = setup();
  const res = await handler(request({ confirmation: DELETE_CONFIRMATION }));
  assertEquals(res.status, 200);
  assertEquals(calls.removed, [['avatars', ['user-1/a.jpg']]]);
  assertEquals(calls.deleted, ['user-1']);
});

Deno.test("ne supprime pas l'utilisateur si le nettoyage des fichiers échoue", async () => {
  const { handler, calls } = setup({
    removeFiles: () => Promise.reject(new Error('storage down')),
  });
  const res = await handler(request({ confirmation: DELETE_CONFIRMATION }));
  assertEquals(res.status, 500);
  assertEquals(calls.deleted, []);
});

Deno.test('refuse de supprimer un compte de démonstration verrouillé', async () => {
  const { handler, calls } = setup({ isLocked: () => Promise.resolve(true) });
  const res = await handler(request({ confirmation: DELETE_CONFIRMATION }));
  assertEquals(res.status, 403);
  assertEquals(await res.json(), { error: 'account_locked' });
  assertEquals(calls.removed, []);
  assertEquals(calls.deleted, []);
});
