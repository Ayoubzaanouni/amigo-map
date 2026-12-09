/**
 * Fournisseurs de géocodage interchangeables. Le mobile n'appelle JAMAIS ces
 * services directement : tout passe par cette fonction (cache, débit limité,
 * User-Agent identifiable, aucune donnée utilisateur transmise).
 */
export type GeocodeKind = 'city' | 'address' | 'reverse';

export interface GeocodeRequest {
  kind: GeocodeKind;
  query?: string;
  lat?: number;
  lng?: number;
  lang: string;
}

export interface GeocodeResult {
  kind: 'city' | 'address';
  label: string;
  name: string;
  city: string | null;
  region: string | null;
  country: string | null;
  countryCode: string | null;
  lat: number;
  lng: number;
}

export interface GeocodingProvider {
  name: string;
  search(request: GeocodeRequest, signal: AbortSignal): Promise<GeocodeResult[]>;
}

export const USER_AGENT = 'amigo-map/0.1 (+https://github.com/Ayoubzaanouni/amigo-map)';

const CITY_VALUES = new Set(['city', 'town', 'village', 'municipality', 'hamlet', 'suburb']);

function joinLabel(parts: (string | null | undefined)[]): string {
  return parts.filter((p, i, all) => p && all.indexOf(p) === i).join(', ');
}

// ---------------------------------------------------------------------------
// Photon (Komoot) — https://photon.komoot.io, usage raisonnable, sans clé.
// ---------------------------------------------------------------------------
interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: Record<string, string | undefined>;
}

export function normalizePhotonFeature(
  feature: PhotonFeature,
  wantCity: boolean,
): GeocodeResult | null {
  const p = feature.properties;
  const [lng, lat] = feature.geometry.coordinates;
  const isCity = p.type === 'city' || (p.osm_key === 'place' && CITY_VALUES.has(p.osm_value ?? ''));
  if (wantCity && !isCity) {
    return null;
  }
  const city = isCity ? (p.name ?? null) : (p.city ?? p.town ?? p.village ?? null);
  const street = [p.housenumber, p.street].filter(Boolean).join(' ');
  const name = isCity ? (p.name ?? '') : street || p.name || '';
  if (!name) {
    return null;
  }
  return {
    kind: isCity ? 'city' : 'address',
    name,
    label: isCity
      ? joinLabel([p.name, p.state, p.country])
      : joinLabel([name, [p.postcode, city].filter(Boolean).join(' '), p.country]),
    city,
    region: p.state ?? null,
    country: p.country ?? null,
    countryCode: p.countrycode ? p.countrycode.toUpperCase() : null,
    lat,
    lng,
  };
}

export function createPhotonProvider(
  baseUrl: string,
  fetchFn: typeof fetch = fetch,
): GeocodingProvider {
  return {
    name: 'photon',
    async search(request, signal) {
      const lang = ['fr', 'en', 'de'].includes(request.lang) ? request.lang : 'default';
      const url = request.kind === 'reverse'
        ? new URL('/reverse', baseUrl)
        : new URL('/api/', baseUrl);
      url.searchParams.set('lang', lang);
      url.searchParams.set('limit', '6');
      if (request.kind === 'reverse') {
        url.searchParams.set('lat', String(request.lat));
        url.searchParams.set('lon', String(request.lng));
      } else {
        url.searchParams.set('q', request.query ?? '');
        if (request.kind === 'city') {
          url.searchParams.set('layer', 'city');
        } else {
          url.searchParams.append('layer', 'house');
          url.searchParams.append('layer', 'street');
        }
        if (request.lat !== undefined && request.lng !== undefined) {
          url.searchParams.set('lat', String(request.lat));
          url.searchParams.set('lon', String(request.lng));
        }
      }
      const response = await fetchFn(url, { headers: { 'User-Agent': USER_AGENT }, signal });
      if (!response.ok) {
        throw new Error(`photon ${response.status}`);
      }
      const body = (await response.json()) as { features?: PhotonFeature[] };
      return (body.features ?? [])
        .map((f) => normalizePhotonFeature(f, request.kind === 'city'))
        .filter((r): r is GeocodeResult => r !== null);
    },
  };
}

// ---------------------------------------------------------------------------
// Nominatim (OpenStreetMap) — 1 requête/s maximum, User-Agent obligatoire.
// Utilisé en secours uniquement, grâce au cache cela reste rare.
// ---------------------------------------------------------------------------
interface NominatimPlace {
  lat: string;
  lon: string;
  addresstype?: string;
  name?: string;
  display_name?: string;
  address?: Record<string, string | undefined>;
}

export function normalizeNominatimPlace(
  place: NominatimPlace,
  wantCity: boolean,
): GeocodeResult | null {
  const a = place.address ?? {};
  const isCity = CITY_VALUES.has(place.addresstype ?? '');
  if (wantCity && !isCity) {
    return null;
  }
  const city = a.city ?? a.town ?? a.village ?? a.municipality ?? null;
  const street = [a.house_number, a.road].filter(Boolean).join(' ');
  const name = isCity ? (place.name ?? city ?? '') : street || place.name || '';
  if (!name) {
    return null;
  }
  return {
    kind: isCity ? 'city' : 'address',
    name,
    label: isCity
      ? joinLabel([name, a.state, a.country])
      : joinLabel([name, [a.postcode, city].filter(Boolean).join(' '), a.country]),
    city: isCity ? name : city,
    region: a.state ?? null,
    country: a.country ?? null,
    countryCode: a.country_code ? a.country_code.toUpperCase() : null,
    lat: Number(place.lat),
    lng: Number(place.lon),
  };
}

export function createNominatimProvider(
  baseUrl: string,
  fetchFn: typeof fetch = fetch,
  options: { name?: string; pathPrefix?: string; apiKey?: string } = {},
): GeocodingProvider {
  return {
    name: options.name ?? 'nominatim',
    async search(request, signal) {
      const reverse = request.kind === 'reverse';
      const url = new URL(
        `${options.pathPrefix ?? ''}${reverse ? '/reverse' : '/search'}`,
        baseUrl,
      );
      if (options.apiKey) {
        url.searchParams.set('key', options.apiKey);
      }
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('addressdetails', '1');
      url.searchParams.set('accept-language', request.lang);
      if (reverse) {
        url.searchParams.set('lat', String(request.lat));
        url.searchParams.set('lon', String(request.lng));
      } else {
        url.searchParams.set('q', request.query ?? '');
        url.searchParams.set('limit', '6');
        if (request.kind === 'city') {
          url.searchParams.set('featureType', 'settlement');
        }
      }
      const response = await fetchFn(url, { headers: { 'User-Agent': USER_AGENT }, signal });
      if (!response.ok) {
        throw new Error(`${options.name ?? 'nominatim'} ${response.status}`);
      }
      const body = (await response.json()) as NominatimPlace | NominatimPlace[];
      return (Array.isArray(body) ? body : [body])
        .map((p) => normalizeNominatimPlace(p, request.kind === 'city'))
        .filter((r): r is GeocodeResult => r !== null);
    },
  };
}

// ---------------------------------------------------------------------------
// LocationIQ — données OpenStreetMap, API compatible Nominatim, offre gratuite
// (5 000 requêtes/jour). Recommandé en production : les services publics
// Photon et Nominatim refusent souvent les IP partagées des hébergeurs cloud.
// ---------------------------------------------------------------------------
export function createLocationIqProvider(
  apiKey: string,
  baseUrl = 'https://eu1.locationiq.com',
  fetchFn: typeof fetch = fetch,
): GeocodingProvider {
  return createNominatimProvider(baseUrl, fetchFn, {
    name: 'locationiq',
    pathPrefix: '/v1',
    apiKey,
  });
}
