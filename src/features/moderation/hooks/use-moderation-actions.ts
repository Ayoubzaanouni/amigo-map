import type { ActionSheetAction } from '@/components/ui';
import { confirm } from '@/utils/confirm';

import type { ModerationTarget } from '../types';
import { useBlockUser } from './use-moderation';

/**
 * Actions « Signaler » et « Bloquer » à ajouter dans une feuille d'actions
 * (membre d'un groupe, ami, message de conversation).
 */
export function useModerationActions(openReport: (target: ModerationTarget) => void) {
  const block = useBlockUser();
  return {
    blockError: block.error,
    actionsFor(target: ModerationTarget): ActionSheetAction[] {
      return [
        {
          label: target.messageId ? 'Signaler ce message' : `Signaler ${target.displayName}`,
          destructive: true,
          onPress: () => openReport(target),
        },
        {
          label: `Bloquer ${target.displayName}`,
          destructive: true,
          onPress: async () => {
            if (
              await confirm({
                title: `Bloquer ${target.displayName} ?`,
                message:
                  'Vous ne verrez plus ses messages, elle ne pourra plus vous inviter ni voir votre localisation. Elle n’est pas prévenue.',
                confirmLabel: 'Bloquer',
                destructive: true,
              })
            ) {
              block.mutate(target.userId);
            }
          },
        },
      ];
    },
  };
}
