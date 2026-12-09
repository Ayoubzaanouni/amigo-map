import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCurrentUserId } from '@/features/auth';

import { locationsRepository, type GeocodeQuery } from '../repositories/locations-repository';
import type { GrantTarget, LocationPrecision, Place } from '../types';

export const locationKeys = {
  all: ['locations'] as const,
  mine: (userId: string) => ['locations', 'mine', userId] as const,
  visible: (groupId: string | null) => ['locations', 'visible', groupId ?? 'all'] as const,
  grants: () => ['locations', 'grants'] as const,
  geocode: (q: GeocodeQuery) =>
    ['geocode', q.kind, q.query.toLowerCase(), q.near?.lat, q.near?.lng] as const,
};

export function useMyLocation() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: locationKeys.mine(userId),
    queryFn: () => locationsRepository.getMyLocation(userId),
  });
}

export function useVisibleLocations(groupId: string | null) {
  return useQuery({
    queryKey: locationKeys.visible(groupId),
    queryFn: () => locationsRepository.listVisible(groupId ?? undefined),
  });
}

export function useLocationGrants() {
  return useQuery({
    queryKey: locationKeys.grants(),
    queryFn: () => locationsRepository.listGrants(),
  });
}

/** Recherche de lieux (≥ 3 caractères, résultats mis en cache côté app et serveur). */
export function useGeocode(query: GeocodeQuery) {
  return useQuery({
    queryKey: locationKeys.geocode(query),
    queryFn: () => locationsRepository.geocode(query),
    enabled: query.query.trim().length >= 3,
    staleTime: 24 * 3600 * 1000,
    retry: false,
  });
}

function useLocationsMutation<TVariables>(fn: (v: TVariables) => Promise<void>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: locationKeys.all }),
  });
}

export function useSetCity() {
  const userId = useCurrentUserId();
  return useLocationsMutation(({ place, keepPrecise }: { place: Place; keepPrecise: boolean }) =>
    locationsRepository.setCity(userId, place, keepPrecise),
  );
}

export function useSetPreciseAddress() {
  const userId = useCurrentUserId();
  return useLocationsMutation((place: Place) =>
    locationsRepository.setPreciseAddress(userId, place),
  );
}

export function useClearPreciseAddress() {
  const userId = useCurrentUserId();
  return useLocationsMutation(() => locationsRepository.clearPreciseAddress(userId));
}

export function useDeleteMyLocation() {
  const userId = useCurrentUserId();
  return useLocationsMutation(() => locationsRepository.deleteMyLocation(userId));
}

export function useAddGrant() {
  const userId = useCurrentUserId();
  return useLocationsMutation(
    ({ target, precision }: { target: GrantTarget; precision: LocationPrecision }) =>
      locationsRepository.addGrant(userId, target, precision),
  );
}

export const useUpdateGrant = () =>
  useLocationsMutation(
    ({ grantId, precision }: { grantId: string; precision: LocationPrecision }) =>
      locationsRepository.updateGrant(grantId, precision),
  );

export const useRemoveGrant = () =>
  useLocationsMutation((grantId: string) => locationsRepository.removeGrant(grantId));
