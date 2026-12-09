import type { AppSupabaseClient } from '@/lib/supabase/client';

import type { Place } from '../types';
import { createLocationsRepository } from './locations-repository';

jest.mock('@/lib/supabase/storage', () => ({ publicStorageUrl: () => null }));
jest.mock('../services/photon-direct', () => ({
  searchPhotonDirect: jest.fn().mockResolvedValue([
    {
      kind: 'city',
      label: 'Lyon (secours)',
      name: 'Lyon',
      city: 'Lyon',
      region: null,
      country: 'France',
      countryCode: 'FR',
      lat: 45.76,
      lng: 4.83,
    },
  ]),
}));

const lyon: Place = {
  kind: 'city',
  label: 'Lyon, France',
  name: 'Lyon',
  city: 'Lyon',
  region: 'ARA',
  country: 'France',
  countryCode: 'FR',
  lat: 45.76,
  lng: 4.83,
};

function fakeClient() {
  const calls: { upsert?: unknown; rpcArgs?: unknown; invoke?: unknown } = {};
  const client = {
    from: () => ({
      upsert: (values: unknown) => {
        calls.upsert = values;
        return Promise.resolve({ data: null, error: null });
      },
    }),
    rpc: (_name: string, args: unknown) => {
      calls.rpcArgs = args;
      return Promise.resolve({
        data: [
          {
            user_id: 'u',
            username: 'u',
            display_name: 'U',
            avatar_path: null,
            is_me: false,
            precision_level: 'city',
            city: 'Lyon',
            region: null,
            country: 'France',
            country_code: 'FR',
            lat: 45.76,
            lng: 4.83,
            address_line: null,
            updated_at: '',
            shared_group_ids: null,
          },
        ],
        error: null,
      });
    },
    functions: {
      invoke: (name: string, opts: unknown) => {
        calls.invoke = { name, opts };
        return Promise.resolve({ data: { results: [lyon] }, error: null });
      },
    },
  } as unknown as AppSupabaseClient;
  return { client, calls };
}

describe('LocationsRepository', () => {
  it('changer de ville efface l’adresse précise (coordonnées ville = centre géocodé)', async () => {
    const { client, calls } = fakeClient();
    await createLocationsRepository(() => client).setCity('me', lyon, false);
    expect(calls.upsert).toEqual({
      user_id: 'me',
      city: 'Lyon',
      region: 'ARA',
      country: 'France',
      country_code: 'FR',
      city_lat: 45.76,
      city_lng: 4.83,
      address_line: null,
      precise_lat: null,
      precise_lng: null,
    });
  });

  it('filtre par groupe et normalise les groupes communs', async () => {
    const { client, calls } = fakeClient();
    const [loc] = await createLocationsRepository(() => client).listVisible('g1');
    expect(calls.rpcArgs).toEqual({ p_group_id: 'g1' });
    expect(loc?.sharedGroupIds).toEqual([]);
    expect(loc?.precision).toBe('city');
  });

  it('géocode via l’Edge Function (jamais en direct)', async () => {
    const { client, calls } = fakeClient();
    const results = await createLocationsRepository(() => client).geocode({
      kind: 'city',
      query: 'Lyon',
    });
    expect(results).toEqual([lyon]);
    expect(calls.invoke).toEqual({
      name: 'geocode',
      opts: { method: 'POST', body: { lang: 'fr', kind: 'city', query: 'Lyon' } },
    });
  });

  it('bascule sur la recherche depuis le téléphone si le serveur n’a aucun géocodeur', async () => {
    const { FunctionsHttpError } = jest.requireActual('@supabase/supabase-js');
    const client = {
      functions: {
        invoke: () =>
          Promise.resolve({
            data: null,
            error: new FunctionsHttpError(new Response(null, { status: 503 })),
          }),
      },
    } as unknown as AppSupabaseClient;
    const results = await createLocationsRepository(() => client).geocode({
      kind: 'city',
      query: 'Lyon',
    });
    expect(results[0]?.label).toBe('Lyon (secours)');
  });
});
