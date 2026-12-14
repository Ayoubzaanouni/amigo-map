import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  liveKeys,
  liveLocationRepository,
  startTracking,
  stopTracking,
} from '@/features/live-location';

import { tripsRepository } from '../repositories/trips-repository';
import type { StartTripInput } from '../types';

export const tripKeys = { all: ['trips'] as const };

/**
 * Trajets en cours. Un nouveau trajet arrive par la notification temps réel ;
 * la distance restante suit les positions en direct. Rafraîchissement de
 * secours toutes les 30 s seulement pendant un trajet.
 */
export function useTrips() {
  return useQuery({
    queryKey: tripKeys.all,
    queryFn: () => tripsRepository.list(),
    refetchInterval: (query) => ((query.state.data?.length ?? 0) > 0 ? 30_000 : false),
  });
}

function useTripMutation<TVariables>(fn: (v: TVariables) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: tripKeys.all });
      void queryClient.invalidateQueries({ queryKey: liveKeys.all });
    },
  });
}

/** Démarre le trajet puis le suivi GPS (comme un partage en direct). */
export const useStartTrip = () =>
  useTripMutation(async (input: StartTripInput) => {
    const id = await tripsRepository.start(input);
    await startTracking();
    return id;
  });

export const useExtendTrip = () =>
  useTripMutation(({ tripId, minutes }: { tripId: string; minutes: number }) =>
    tripsRepository.extend(tripId, minutes),
  );

/** Termine le trajet ; coupe le GPS s'il ne reste aucun autre partage. */
export const useFinishTrip = () =>
  useTripMutation(async ({ tripId, arrived }: { tripId: string; arrived: boolean }) => {
    await tripsRepository.finish(tripId, arrived);
    const remaining = await liveLocationRepository.listActiveShares();
    if (remaining.length === 0) await stopTracking();
  });
