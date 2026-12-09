import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { liveLocationRepository } from '../repositories/live-location-repository';
import { startTracking, stopTracking } from '../services/location-tracking';
import { useTrackingStore } from '../tracking-store';
import type { StartShareInput } from '../types';

export const liveKeys = {
  all: ['live'] as const,
  shares: () => ['live', 'shares'] as const,
  positions: () => ['live', 'positions'] as const,
};

export function useActiveShares() {
  return useQuery({
    queryKey: liveKeys.shares(),
    queryFn: () => liveLocationRepository.listActiveShares(),
    // Fait disparaître les partages expirés sans action de l'utilisateur.
    refetchInterval: 60_000,
  });
}

/**
 * Positions en direct visibles : mises à jour par Supabase Realtime (filtré par
 * la RLS), avec un rafraîchissement périodique de secours.
 */
export function useLivePositions() {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      liveLocationRepository.subscribe(() =>
        queryClient.invalidateQueries({ queryKey: liveKeys.positions() }),
      ),
    [queryClient],
  );
  return useQuery({
    queryKey: liveKeys.positions(),
    queryFn: () => liveLocationRepository.listLivePositions(),
    refetchInterval: 30_000,
  });
}

export function useStartShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: StartShareInput) => {
      const id = await liveLocationRepository.startShare(input);
      await startTracking();
      return id;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: liveKeys.all }),
  });
}

export function useStopShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (shareId: string) => {
      await liveLocationRepository.stopShare(shareId);
      const remaining = await liveLocationRepository.listActiveShares();
      if (remaining.length === 0) {
        await stopTracking();
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: liveKeys.all }),
  });
}

/**
 * Synchronise le suivi GPS avec les partages actifs : reprend le suivi au
 * premier plan après un redémarrage de l'app, l'arrête quand tout a expiré.
 */
export function useTrackingSync() {
  const shares = useActiveShares();
  const mode = useTrackingStore((s) => s.mode);
  const count = shares.data?.length;
  useEffect(() => {
    if (count === undefined) return;
    if (count > 0 && mode === 'off') {
      startTracking().catch(() => undefined);
    } else if (count === 0 && mode !== 'off') {
      void stopTracking();
    }
  }, [count, mode]);
}
