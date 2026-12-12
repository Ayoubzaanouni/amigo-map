import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { eventItemsRepository } from '../repositories/event-items-repository';

export const eventItemKeys = {
  list: (eventId: string) => ['event-items', eventId] as const,
};

/** Liste « Qui ramène quoi ? », rafraîchie toutes les 30 s quand elle est affichée. */
export function useEventItems(eventId: string, options: { live?: boolean } = {}) {
  return useQuery({
    queryKey: eventItemKeys.list(eventId),
    queryFn: () => eventItemsRepository.list(eventId),
    refetchInterval: options.live ? 30_000 : false,
  });
}

function useItemMutation<TVariables>(eventId: string, fn: (v: TVariables) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: eventItemKeys.list(eventId) }),
  });
}

export const useAddEventItem = (eventId: string) =>
  useItemMutation(eventId, ({ label, assignToMe }: { label: string; assignToMe: boolean }) =>
    eventItemsRepository.add(eventId, label, assignToMe),
  );

export const useClaimEventItem = (eventId: string) =>
  useItemMutation(eventId, ({ itemId, claim }: { itemId: string; claim: boolean }) =>
    eventItemsRepository.claim(itemId, claim),
  );

export const useSetEventItemDone = (eventId: string) =>
  useItemMutation(eventId, ({ itemId, done }: { itemId: string; done: boolean }) =>
    eventItemsRepository.setDone(itemId, done),
  );

export const useDeleteEventItem = (eventId: string) =>
  useItemMutation(eventId, (itemId: string) => eventItemsRepository.remove(itemId));
