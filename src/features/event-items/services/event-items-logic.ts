import type { EventItem } from '../types';

/** « 3/7 pris en charge » pour le bouton de la sortie. */
export function itemsSummary(items: readonly EventItem[]): string {
  if (items.length === 0) return 'Qui ramène quoi ?';
  const taken = items.filter((i) => i.assignedTo !== null).length;
  return `Qui ramène quoi ? · ${taken}/${items.length} pris en charge`;
}

/** Ordre d'affichage : à prendre, puis pris, puis faits (ordre d'ajout ensuite). */
export function sortItems(items: readonly EventItem[]): EventItem[] {
  const rank = (i: EventItem) => (i.done ? 2 : i.assignedTo ? 1 : 0);
  return [...items].sort((a, b) => rank(a) - rank(b) || a.createdAt.localeCompare(b.createdAt));
}

/** Ce que la personne connectée peut faire sur un élément. */
export function itemActions(
  item: EventItem,
  me: string,
  isOrganizer: boolean,
): { canClaim: boolean; canRelease: boolean; canDelete: boolean } {
  return {
    canClaim: item.assignedTo === null,
    canRelease: item.assignedTo === me,
    canDelete: item.createdBy === me || isOrganizer,
  };
}
