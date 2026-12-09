import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { eventsRepository } from '../repositories/events-repository';
import type { EventInput, EventInvitees, RsvpStatus } from '../types';

export const eventKeys = {
  all: ['events'] as const,
  list: (past: boolean) => ['events', 'list', past] as const,
  detail: (id: string) => ['events', id] as const,
  participants: (id: string) => ['events', id, 'participants'] as const,
};

export const useMyEvents = (past: boolean) =>
  useQuery({ queryKey: eventKeys.list(past), queryFn: () => eventsRepository.listMyEvents(past) });

export const useEvent = (eventId: string) =>
  useQuery({
    queryKey: eventKeys.detail(eventId),
    queryFn: () => eventsRepository.getEvent(eventId),
  });

export const useEventParticipants = (eventId: string) =>
  useQuery({
    queryKey: eventKeys.participants(eventId),
    queryFn: () => eventsRepository.listParticipants(eventId),
  });

function useEventsMutation<TVariables, TResult>(fn: (v: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: eventKeys.all }),
  });
}

export const useCreateEvent = () =>
  useEventsMutation(({ input, invitees }: { input: EventInput; invitees: EventInvitees }) =>
    eventsRepository.createEvent(input, invitees),
  );

export const useUpdateEvent = (eventId: string) =>
  useEventsMutation((input: EventInput) => eventsRepository.updateEvent(eventId, input));

export const useInviteToEvent = (eventId: string) =>
  useEventsMutation((invitees: EventInvitees) => eventsRepository.invite(eventId, invitees));

export const useRespondToEvent = (eventId: string) =>
  useEventsMutation((status: Exclude<RsvpStatus, 'pending'>) =>
    eventsRepository.respond(eventId, status),
  );

export const useCancelEvent = () => useEventsMutation((id: string) => eventsRepository.cancel(id));

export const useDeleteEvent = () => useEventsMutation((id: string) => eventsRepository.remove(id));
