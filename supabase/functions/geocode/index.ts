import '@supabase/functions-js/edge-runtime.d.ts';

import { createAdminClient, getUserIdFromToken } from '../_shared/supabase.ts';
import { createGeocodeHandler } from './handler.ts';
import {
  createLocationIqProvider,
  createNominatimProvider,
  createPhotonProvider,
  type GeocodeResult,
  type GeocodingProvider,
} from './providers.ts';

const admin = createAdminClient();
const CACHE_TTL_MS = 30 * 24 * 3600 * 1000;
const LOCATIONIQ_KEY = Deno.env.get('GEOCODER_LOCATIONIQ_KEY');
const locationIq: GeocodingProvider[] = LOCATIONIQ_KEY
  ? [createLocationIqProvider(LOCATIONIQ_KEY)]
  : [];

Deno.serve(
  createGeocodeHandler({
    getUserId: getUserIdFromToken,
    timeoutMs: 8000,
    providers: [
      // Fournisseur à clé (recommandé en production), s'il est configuré.
      ...locationIq,
      createPhotonProvider(Deno.env.get('GEOCODER_PHOTON_URL') ?? 'https://photon.komoot.io'),
      createNominatimProvider(
        Deno.env.get('GEOCODER_NOMINATIM_URL') ?? 'https://nominatim.openstreetmap.org',
      ),
    ],
    async rateHit(userId) {
      const { data, error } = await admin.rpc('geocode_rate_hit', { p_user_id: userId });
      if (error) throw error;
      return data === true;
    },
    async cacheGet(key) {
      const { data } = await admin
        .from('geocode_cache')
        .select('results, created_at')
        .eq('cache_key', key)
        .maybeSingle();
      if (!data || Date.now() - new Date(data.created_at).getTime() > CACHE_TTL_MS) {
        return null;
      }
      return data.results as GeocodeResult[];
    },
    async cachePut(key, provider, results) {
      await admin
        .from('geocode_cache')
        .upsert({ cache_key: key, provider, results, created_at: new Date().toISOString() });
    },
  }),
);
