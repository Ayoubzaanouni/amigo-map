import { FunctionsHttpError } from '@supabase/supabase-js';

import { AppError, toAppError } from '@/errors';
import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import { searchPhotonDirect } from '../services/photon-direct';
import type {
  GrantTarget,
  LocationGrant,
  LocationPrecision,
  MyLocation,
  Place,
  VisibleLocation,
} from '../types';

export interface GeocodeQuery {
  kind: 'city' | 'address';
  query: string;
  near?: { lat: number; lng: number };
}

export interface LocationsRepository {
  getMyLocation(userId: string): Promise<MyLocation | null>;
  /** Définit la ville ; conserve l'adresse précise seulement si demandé. */
  setCity(userId: string, city: Place, keepPrecise: boolean): Promise<void>;
  setPreciseAddress(userId: string, address: Place): Promise<void>;
  clearPreciseAddress(userId: string): Promise<void>;
  deleteMyLocation(userId: string): Promise<void>;
  listVisible(groupId?: string): Promise<VisibleLocation[]>;
  listGrants(): Promise<LocationGrant[]>;
  addGrant(ownerId: string, target: GrantTarget, precision: LocationPrecision): Promise<void>;
  updateGrant(grantId: string, precision: LocationPrecision): Promise<void>;
  removeGrant(grantId: string): Promise<void>;
  geocode(query: GeocodeQuery): Promise<Place[]>;
  reverseGeocode(lat: number, lng: number): Promise<Place[]>;
}

async function invokeGeocode(client: AppSupabaseClient, body: object): Promise<Place[]> {
  const { data, error } = await client.functions.invoke<{ results: Place[] }>('geocode', {
    method: 'POST',
    body: { lang: 'fr', ...body },
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const status = (error.context as Response | undefined)?.status;
      if (status === 429) {
        throw new AppError('rate_limited', { cause: error });
      }
      if (status === 503) {
        throw new AppError('network', {
          userMessage: 'Le service de recherche de lieux est momentanément indisponible.',
          cause: error,
        });
      }
    }
    throw toAppError(error);
  }
  return data?.results ?? [];
}

export function createLocationsRepository(getClient: () => AppSupabaseClient): LocationsRepository {
  return {
    async getMyLocation(userId) {
      const row = await unwrap(() =>
        getClient().from('locations').select('*').eq('user_id', userId).maybeSingle(),
      );
      if (!row) {
        return null;
      }
      return {
        city: row.city,
        region: row.region,
        country: row.country,
        countryCode: row.country_code,
        cityLat: row.city_lat,
        cityLng: row.city_lng,
        addressLine: row.address_line,
        preciseLat: row.precise_lat,
        preciseLng: row.precise_lng,
        updatedAt: row.updated_at,
      };
    },

    async setCity(userId, city, keepPrecise) {
      const values = {
        user_id: userId,
        city: city.city ?? city.name,
        region: city.region,
        country: city.country ?? '—',
        country_code: city.countryCode,
        city_lat: city.lat,
        city_lng: city.lng,
        ...(keepPrecise ? {} : { address_line: null, precise_lat: null, precise_lng: null }),
      };
      await unwrap(() => getClient().from('locations').upsert(values, { onConflict: 'user_id' }));
    },

    async setPreciseAddress(userId, address) {
      const rows = await unwrap(() =>
        getClient()
          .from('locations')
          .update({
            address_line: address.label.slice(0, 200),
            precise_lat: address.lat,
            precise_lng: address.lng,
          })
          .eq('user_id', userId)
          .select('user_id'),
      );
      if (!rows || rows.length === 0) {
        throw new AppError('validation', { userMessage: 'Choisissez d’abord votre ville.' });
      }
    },

    async clearPreciseAddress(userId) {
      await unwrap(() =>
        getClient()
          .from('locations')
          .update({ address_line: null, precise_lat: null, precise_lng: null })
          .eq('user_id', userId),
      );
    },

    async deleteMyLocation(userId) {
      await unwrap(() => getClient().from('locations').delete().eq('user_id', userId));
    },

    async listVisible(groupId) {
      const rows = await unwrap(() =>
        getClient().rpc('get_visible_locations', groupId ? { p_group_id: groupId } : {}),
      );
      return (rows ?? []).map((r) => ({
        userId: r.user_id,
        username: r.username,
        displayName: r.display_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
        isMe: r.is_me,
        precision: r.precision_level,
        city: r.city,
        region: r.region,
        country: r.country,
        countryCode: r.country_code,
        lat: r.lat,
        lng: r.lng,
        addressLine: r.address_line,
        updatedAt: r.updated_at,
        sharedGroupIds: r.shared_group_ids ?? [],
      }));
    },

    async listGrants() {
      const rows = await unwrap(() => getClient().rpc('list_my_location_grants'));
      return (rows ?? []).map((r) => ({
        id: r.id,
        precision: r.precision_level,
        granteeUserId: r.grantee_user_id,
        granteeGroupId: r.grantee_group_id,
        label: r.label,
        avatarUrl: r.grantee_user_id
          ? publicStorageUrl('avatars', r.avatar_path)
          : publicStorageUrl('group-images', r.avatar_path),
        color: r.color,
      }));
    },

    async addGrant(ownerId, target, precision) {
      await unwrap(() =>
        getClient()
          .from('location_grants')
          .insert({
            owner_id: ownerId,
            precision_level: precision,
            grantee_user_id: 'userId' in target ? target.userId : null,
            grantee_group_id: 'groupId' in target ? target.groupId : null,
          }),
      );
    },

    async updateGrant(grantId, precision) {
      await unwrap(() =>
        getClient()
          .from('location_grants')
          .update({ precision_level: precision })
          .eq('id', grantId),
      );
    },

    async removeGrant(grantId) {
      await unwrap(() => getClient().from('location_grants').delete().eq('id', grantId));
    },

    async geocode({ kind, query, near }) {
      try {
        return await invokeGeocode(getClient(), { kind, query, ...(near ?? {}) });
      } catch (error) {
        // Serveur sans géocodeur disponible : secours depuis le téléphone.
        if (error instanceof AppError && error.code === 'network') {
          try {
            return await searchPhotonDirect(kind, query);
          } catch {
            throw error;
          }
        }
        throw error;
      }
    },

    reverseGeocode(lat, lng) {
      return invokeGeocode(getClient(), { kind: 'reverse', lat, lng });
    },
  };
}

export const locationsRepository: LocationsRepository = createLocationsRepository(getSupabase);
