import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { usePreferencesStore } from '@/store/preferences-store';

import { savedPlacesRepository } from '../repositories/saved-places-repository';
import { syncGeofences } from '../services/geofencing';
import type { SavePlaceInput } from '../types';

export const placeKeys = {
  mine: ['saved-places', 'mine'] as const,
  forMe: ['saved-places', 'for-me'] as const,
};

export const useMyPlaces = () =>
  useQuery({ queryKey: placeKeys.mine, queryFn: () => savedPlacesRepository.listMine() });

export const usePlaceAlertsForMe = () =>
  useQuery({ queryKey: placeKeys.forMe, queryFn: () => savedPlacesRepository.listAlertsForMe() });

function usePlacesMutation<T>(fn: (v: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved-places'] }),
  });
}

export const useSavePlace = () =>
  usePlacesMutation((input: SavePlaceInput) => savedPlacesRepository.save(input));
export const useDeletePlace = () =>
  usePlacesMutation((id: string) => savedPlacesRepository.remove(id));
export const useMutePlaceAlert = () =>
  usePlacesMutation((id: string) => savedPlacesRepository.mute(id));

/** Garde la surveillance du téléphone alignée sur les lieux et la préférence. */
export function useGeofenceSync() {
  const enabled = usePreferencesStore((s) => s.placeAlertsEnabled);
  const places = useMyPlaces();
  useEffect(() => {
    if (!places.data) return;
    void syncGeofences(places.data, enabled).catch(() => undefined);
  }, [places.data, enabled]);
}
