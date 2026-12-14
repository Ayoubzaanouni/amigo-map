import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { useEffect } from 'react';

import { useCurrentUserId } from '@/features/auth';

import { liveLocationRepository } from '../repositories/live-location-repository';
import { setTrackingTargets, startTracking, stopTracking } from '../services/location-tracking';
import { useTrackingStore } from '../tracking-store';
import type { BubbleHours, BubbleRadius, StartShareInput } from '../types';

export const liveKeys = {
  all: ['live'] as const,
  shares: () => ['live', 'shares'] as const,
  positions: () => ['live', 'positions'] as const,
  bubble: (userId: string) => ['live', 'bubble', userId] as const,
};

/** Sa bulle en cours (null sans bulle ou après expiration). */
export function useMyBubble() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: liveKeys.bubble(userId),
    queryFn: () => liveLocationRepository.getMyBubble(userId),
    select: (bubble) =>
      bubble && new Date(bubble.expiresAt).getTime() > Date.now() ? bubble : null,
    refetchInterval: 60_000,
  });
}

/** Crée une bulle autour de sa position actuelle. */
export function useStartBubble() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ radiusM, hours }: { radiusM: BubbleRadius; hours: BubbleHours }) => {
      const here = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return liveLocationRepository.startBubble(
        { lat: here.coords.latitude, lng: here.coords.longitude },
        radiusM,
        hours,
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: liveKeys.all }),
  });
}

export function useStopBubble() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => liveLocationRepository.stopBubble(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: liveKeys.all }),
  });
}

export function useActiveShares() {
  return useQuery({
    queryKey: liveKeys.shares(),
    queryFn: () => liveLocationRepository.listActiveShares(),
    // Fait disparaître les partages expirés sans action de l'utilisateur.
    refetchInterval: 60_000,
  });
}

/**
 * Positions en direct visibles : mises à jour par Supabase Realtime via
 * useRealtimeSync. Le rafraîchissement périodique n'est qu'un secours, et
 * seulement quand quelqu'un partage sa position.
 */
export function useLivePositions() {
  return useQuery({
    queryKey: liveKeys.positions(),
    queryFn: () => liveLocationRepository.listLivePositions(),
    refetchInterval: (query) => ((query.state.data?.length ?? 0) > 0 ? 60_000 : false),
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
 * Synchronise le suivi GPS avec les partages actifs et l'historique : reprend
 * le suivi après un redémarrage de l'app, l'arrête quand plus rien n'en a besoin.
 * `historyEnabled` vaut undefined tant que le réglage n'est pas chargé.
 */
export function useTrackingSync(historyEnabled: boolean | undefined) {
  const shares = useActiveShares();
  const mode = useTrackingStore((s) => s.mode);
  const count = shares.data?.length;
  useEffect(() => {
    if (count === undefined || historyEnabled === undefined) return;
    setTrackingTargets({ live: count > 0, history: historyEnabled });
    const needed = count > 0 || historyEnabled;
    if (needed && mode === 'off') {
      startTracking().catch(() => undefined);
    } else if (!needed && mode !== 'off') {
      void stopTracking();
    }
  }, [count, historyEnabled, mode]);
}
