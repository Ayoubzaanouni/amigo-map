import { assertEquals } from '@std/assert';

import { normalizeNominatimPlace, normalizePhotonFeature } from './providers.ts';

Deno.test('Photon : une ville garde le centre fourni par le géocodeur', () => {
  const r = normalizePhotonFeature(
    {
      geometry: { coordinates: [4.832, 45.7578] },
      properties: {
        type: 'city',
        osm_key: 'place',
        osm_value: 'city',
        name: 'Lyon',
        state: 'Auvergne-Rhône-Alpes',
        country: 'France',
        countrycode: 'FR',
      },
    },
    true,
  );
  assertEquals(r, {
    kind: 'city',
    name: 'Lyon',
    label: 'Lyon, Auvergne-Rhône-Alpes, France',
    city: 'Lyon',
    region: 'Auvergne-Rhône-Alpes',
    country: 'France',
    countryCode: 'FR',
    lat: 45.7578,
    lng: 4.832,
  });
});

Deno.test('Photon : une adresse est écartée lors d’une recherche de ville', () => {
  const feature = {
    geometry: { coordinates: [2.35, 48.85] as [number, number] },
    properties: {
      type: 'house',
      housenumber: '10',
      street: 'Rue de Rivoli',
      city: 'Paris',
      postcode: '75004',
      country: 'France',
      countrycode: 'fr',
    },
  };
  assertEquals(normalizePhotonFeature(feature, true), null);
  const address = normalizePhotonFeature(feature, false);
  assertEquals(address?.name, '10 Rue de Rivoli');
  assertEquals(address?.label, '10 Rue de Rivoli, 75004 Paris, France');
  assertEquals(address?.countryCode, 'FR');
});

Deno.test('Nominatim : normalisation d’une ville', () => {
  const r = normalizeNominatimPlace(
    {
      lat: '38.72',
      lon: '-9.14',
      addresstype: 'city',
      name: 'Lisboa',
      address: { city: 'Lisboa', state: 'Lisboa', country: 'Portugal', country_code: 'pt' },
    },
    true,
  );
  assertEquals(r?.city, 'Lisboa');
  assertEquals(r?.countryCode, 'PT');
  assertEquals(r?.lat, 38.72);
});
