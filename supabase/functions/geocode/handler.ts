import { bearerToken, errorResponse, json } from '../_shared/http.ts';
import type { GeocodeKind, GeocodeRequest, GeocodeResult, GeocodingProvider } from './providers.ts';

export interface GeocodeDeps {
  getUserId(accessToken: string): Promise<string | null>;
  /** false si l'utilisateur dépasse la limite de requêtes. */
  rateHit(userId: string): Promise<boolean>;
  cacheGet(key: string): Promise<GeocodeResult[] | null>;
  cachePut(key: string, provider: string, results: GeocodeResult[]): Promise<void>;
  /** Par ordre de préférence : le suivant sert de secours. */
  providers: GeocodingProvider[];
  timeoutMs: number;
}

const KINDS: GeocodeKind[] = ['city', 'address', 'reverse'];

export function parseGeocodeRequest(body: unknown): GeocodeRequest | null {
  if (typeof body !== 'object' || body === null) return null;
  const b = body as Record<string, unknown>;
  const kind = b.kind as GeocodeKind;
  if (!KINDS.includes(kind)) return null;
  const lang = typeof b.lang === 'string' && /^[a-z]{2}$/.test(b.lang) ? b.lang : 'fr';
  const lat = typeof b.lat === 'number' && Math.abs(b.lat) <= 90 ? b.lat : undefined;
  const lng = typeof b.lng === 'number' && Math.abs(b.lng) <= 180 ? b.lng : undefined;
  if (kind === 'reverse') {
    return lat !== undefined && lng !== undefined ? { kind, lat, lng, lang } : null;
  }
  const query = typeof b.query === 'string' ? b.query.trim().replace(/\s+/g, ' ') : '';
  if (query.length < 2 || query.length > 200) return null;
  return { kind, query, lang, lat, lng };
}

/** Clé de cache : les coordonnées sont arrondies (~1 km) pour mutualiser les requêtes. */
export async function cacheKey(request: GeocodeRequest): Promise<string> {
  const round = (v?: number) => (v === undefined ? '' : v.toFixed(2));
  const raw = [
    request.kind,
    request.lang,
    request.query?.toLowerCase() ?? '',
    round(request.lat),
    round(request.lng),
  ].join('|');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createGeocodeHandler(deps: GeocodeDeps) {
  return async (req: Request): Promise<Response> => {
    if (req.method !== 'POST') {
      return errorResponse('method_not_allowed', 405);
    }
    const token = bearerToken(req.headers.get('Authorization'));
    const userId = token ? await deps.getUserId(token) : null;
    if (!userId) {
      return errorResponse('unauthorized', 401);
    }
    const request = parseGeocodeRequest(await req.json().catch(() => null));
    if (!request) {
      return json({ error: 'invalid_request' }, 400);
    }

    const key = await cacheKey(request);
    const cached = await deps.cacheGet(key);
    if (cached) {
      return json({ results: cached, cached: true });
    }
    if (!(await deps.rateHit(userId))) {
      return json({ error: 'rate_limited' }, 429);
    }

    const failures: { provider: string; error: string }[] = [];
    for (const provider of deps.providers) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), deps.timeoutMs);
      try {
        const results = await provider.search(request, controller.signal);
        await deps.cachePut(key, provider.name, results);
        return json({ results, cached: false });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failures.push({ provider: provider.name, error: message.slice(0, 120) });
        console.warn('geocode provider failed', { provider: provider.name, error: message });
      } finally {
        clearTimeout(timer);
      }
    }
    // Raisons techniques des fournisseurs (codes HTTP, délais) : aide au diagnostic.
    return json({ error: 'geocoder_unavailable', failures }, 503);
  };
}
