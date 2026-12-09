// Normalisation partagée avec l'Edge Function « geocode » (source unique).
import {
  normalizePhotonFeature,
  USER_AGENT,
} from '../../../../supabase/functions/geocode/providers';
import type { Place } from '../types';

const PHOTON_URL = 'https://photon.komoot.io/api/';

/**
 * Secours : recherche Photon directement depuis le téléphone, utilisée
 * UNIQUEMENT si le serveur n'a aucun géocodeur disponible (les services publics
 * refusent souvent les IP des hébergeurs cloud). Seul le texte recherché est
 * envoyé, sans identité ; Photon voit toutefois l'adresse IP du téléphone
 * (voir docs/PRIVACY.md). Configurer GEOCODER_LOCATIONIQ_KEY côté serveur
 * rend ce secours inutile.
 */
export async function searchPhotonDirect(
  kind: 'city' | 'address',
  query: string,
): Promise<Place[]> {
  const url = new URL(PHOTON_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('lang', 'fr');
  url.searchParams.set('limit', '6');
  if (kind === 'city') {
    url.searchParams.set('layer', 'city');
  } else {
    url.searchParams.append('layer', 'house');
    url.searchParams.append('layer', 'street');
  }
  const response = await fetch(url.toString(), { headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok) {
    throw new Error(`photon ${response.status}`);
  }
  const body = (await response.json()) as {
    features?: Parameters<typeof normalizePhotonFeature>[0][];
  };
  return (body.features ?? [])
    .map((f) => normalizePhotonFeature(f, kind === 'city'))
    .filter((p): p is Place => p !== null);
}
