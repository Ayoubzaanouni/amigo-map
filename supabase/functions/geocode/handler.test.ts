import { assertEquals } from '@std/assert';

import {
  cacheKey,
  createGeocodeHandler,
  type GeocodeDeps,
  parseGeocodeRequest,
} from './handler.ts';
import type { GeocodeResult, GeocodingProvider } from './providers.ts';

const paris: GeocodeResult = {
  kind: 'city',
  label: 'Paris, Île-de-France, France',
  name: 'Paris',
  city: 'Paris',
  region: 'Île-de-France',
  country: 'France',
  countryCode: 'FR',
  lat: 48.85,
  lng: 2.35,
};

function provider(name: string, impl: () => Promise<GeocodeResult[]>): GeocodingProvider {
  return { name, search: impl };
}

function setup(overrides: Partial<GeocodeDeps> = {}) {
  const cache = new Map<string, GeocodeResult[]>();
  const deps: GeocodeDeps = {
    getUserId: (t) => Promise.resolve(t === 'valid' ? 'u1' : null),
    rateHit: () => Promise.resolve(true),
    cacheGet: (k) => Promise.resolve(cache.get(k) ?? null),
    cachePut: (k, _p, r) => {
      cache.set(k, r);
      return Promise.resolve();
    },
    providers: [provider('photon', () => Promise.resolve([paris]))],
    timeoutMs: 1000,
    ...overrides,
  };
  return { handler: createGeocodeHandler(deps), cache };
}

const post = (body: unknown, token: string | null = 'valid') =>
  new Request('http://localhost/geocode', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(body),
  });

Deno.test('valide la requête', () => {
  assertEquals(parseGeocodeRequest({ kind: 'city', query: ' Paris ' })?.query, 'Paris');
  assertEquals(parseGeocodeRequest({ kind: 'city', query: 'P' }), null);
  assertEquals(parseGeocodeRequest({ kind: 'reverse', lat: 100, lng: 2 }), null);
  assertEquals(parseGeocodeRequest({ kind: 'other', query: 'Paris' }), null);
});

Deno.test('refuse un appel non authentifié', async () => {
  const { handler } = setup();
  assertEquals((await handler(post({ kind: 'city', query: 'Paris' }, null))).status, 401);
});

Deno.test('géocode puis sert la réponse depuis le cache', async () => {
  let calls = 0;
  const { handler } = setup({
    providers: [provider('photon', () => {
      calls++;
      return Promise.resolve([paris]);
    })],
  });
  const first = await (await handler(post({ kind: 'city', query: 'Paris' }))).json();
  const second = await (await handler(post({ kind: 'city', query: 'paris' }))).json();
  assertEquals(first, { results: [paris], cached: false });
  assertEquals(second.cached, true);
  assertEquals(calls, 1);
});

Deno.test('bascule sur le fournisseur de secours', async () => {
  const { handler } = setup({
    providers: [
      provider('photon', () => Promise.reject(new Error('down'))),
      provider('nominatim', () => Promise.resolve([paris])),
    ],
  });
  const res = await handler(post({ kind: 'city', query: 'Paris' }));
  assertEquals((await res.json()).results, [paris]);
});

Deno.test('limite le débit par utilisateur', async () => {
  const { handler } = setup({ rateHit: () => Promise.resolve(false) });
  assertEquals((await handler(post({ kind: 'city', query: 'Paris' }))).status, 429);
});

Deno.test('signale un géocodeur indisponible', async () => {
  const { handler } = setup({
    providers: [provider('photon', () => Promise.reject(new Error('x')))],
  });
  assertEquals((await handler(post({ kind: 'city', query: 'Paris' }))).status, 503);
});

Deno.test('la clé de cache arrondit les coordonnées', async () => {
  const a = await cacheKey({ kind: 'reverse', lat: 48.8566, lng: 2.3522, lang: 'fr' });
  const b = await cacheKey({ kind: 'reverse', lat: 48.8571, lng: 2.3489, lang: 'fr' });
  assertEquals(a, b);
});
