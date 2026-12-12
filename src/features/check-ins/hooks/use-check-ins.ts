import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { checkInsRepository } from '../repositories/check-ins-repository';
import type { SendCheckInInput } from '../types';

export const checkInKeys = { all: ['check-ins'] as const };

export const useCheckIns = () =>
  useQuery({ queryKey: checkInKeys.all, queryFn: () => checkInsRepository.list() });

export function useSendCheckIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SendCheckInInput) => checkInsRepository.send(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: checkInKeys.all }),
  });
}

export const useRequestCheckIn = () =>
  useMutation({ mutationFn: (userId: string) => checkInsRepository.requestCheckIn(userId) });
