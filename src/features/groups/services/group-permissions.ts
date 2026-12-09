import type { GroupRole } from '../types';

/**
 * Règles d'autorisation des groupes, miroir des fonctions SQL (le serveur reste
 * l'autorité). Elles servent à n'afficher que les actions réellement permises.
 */
export const isAdminRole = (role: GroupRole | null | undefined) =>
  role === 'owner' || role === 'admin';

export const canInvite = isAdminRole;
export const canEditGroup = isAdminRole;
export const canDeleteGroup = (role: GroupRole | null | undefined) => role === 'owner';

export function canRemoveMember(caller: GroupRole, target: GroupRole, isSelf: boolean): boolean {
  if (isSelf || target === 'owner' || caller === 'member') {
    return false;
  }
  return target === 'member' || caller === 'owner';
}

export function canPromoteToAdmin(caller: GroupRole, target: GroupRole): boolean {
  return isAdminRole(caller) && target === 'member';
}

export function canDemoteAdmin(caller: GroupRole, target: GroupRole): boolean {
  return caller === 'owner' && target === 'admin';
}

export function canTransferOwnership(caller: GroupRole, target: GroupRole, isSelf: boolean) {
  return caller === 'owner' && !isSelf && target !== 'owner';
}
