import { useMutation } from '@tanstack/react-query';

import { useSignOut } from '@/features/auth';

import { accountRepository } from '../repositories/account-repository';
import { shareExportFile } from '../services/export-file';

export function useExportMyData() {
  return useMutation({
    mutationFn: async () => {
      const data = await accountRepository.exportMyData();
      await shareExportFile(data);
    },
  });
}

/**
 * Supprime le compte puis ferme la session locale : la garde de navigation
 * renvoie automatiquement vers l'écran de connexion.
 */
export function useDeleteAccount() {
  const signOut = useSignOut();
  return useMutation({
    mutationFn: async () => {
      await accountRepository.deleteMyAccount();
      await signOut.mutateAsync();
    },
  });
}
