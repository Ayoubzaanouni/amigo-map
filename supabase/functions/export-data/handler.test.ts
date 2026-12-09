import { assertEquals } from '@std/assert';

import { createExportDataHandler, EXPORT_FORMAT_VERSION } from './handler.ts';

const handler = createExportDataHandler({
  getUserId: (token) => Promise.resolve(token === 'valid' ? 'user-1' : null),
  collect: (_token, userId) => Promise.resolve({ profile: { id: userId, username: 'lea' } }),
  now: () => new Date('2026-12-09T10:00:00Z'),
});

function request(token: string | null, method = 'POST') {
  return new Request('http://localhost/export-data', {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

Deno.test('refuse un appel non authentifié', async () => {
  assertEquals((await handler(request(null))).status, 401);
  assertEquals((await handler(request('forged'))).status, 401);
});

Deno.test("exporte les données de l'utilisateur avec métadonnées", async () => {
  const res = await handler(request('valid'));
  assertEquals(res.status, 200);
  assertEquals(await res.json(), {
    format_version: EXPORT_FORMAT_VERSION,
    exported_at: '2026-12-09T10:00:00.000Z',
    user_id: 'user-1',
    profile: { id: 'user-1', username: 'lea' },
  });
});

Deno.test('signale une erreur interne sans planter', async () => {
  const failing = createExportDataHandler({
    getUserId: () => Promise.resolve('user-1'),
    collect: () => Promise.reject(new Error('db down')),
    now: () => new Date(),
  });
  assertEquals((await failing(request('valid'))).status, 500);
});
