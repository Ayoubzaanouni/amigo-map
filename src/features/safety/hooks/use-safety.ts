import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { safetyRepository } from '../repositories/safety-repository';

export const safetyKeys = {
  contacts: ['safety', 'contacts'] as const,
  alerts: ['safety', 'alerts'] as const,
};

export const useEmergencyContacts = () =>
  useQuery({ queryKey: safetyKeys.contacts, queryFn: () => safetyRepository.listContacts() });

/**
 * Alertes SOS. Une nouvelle alerte arrive par la notification temps réel
 * (useRealtimeSync) ; le rafraîchissement de 2 min n'est qu'un secours.
 */
export const useSosAlerts = () =>
  useQuery({
    queryKey: safetyKeys.alerts,
    queryFn: () => safetyRepository.listAlerts(),
    refetchInterval: 2 * 60_000,
  });

function useSafetyMutation<T>(fn: (v: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['safety'] }),
  });
}

export const useAddEmergencyContact = () =>
  useSafetyMutation((id: string) => safetyRepository.addContact(id));
export const useRemoveEmergencyContact = () =>
  useSafetyMutation((id: string) => safetyRepository.removeContact(id));
export const useLeaveEmergencyContacts = () =>
  useSafetyMutation((id: string) => safetyRepository.leaveContacts(id));
export const useTriggerSos = () =>
  useSafetyMutation((position: { lat: number; lng: number; accuracyM: number | null } | null) =>
    safetyRepository.triggerSos(position),
  );
export const useResolveSos = () => useSafetyMutation((_: void) => safetyRepository.resolveSos());
