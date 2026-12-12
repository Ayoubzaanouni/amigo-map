/** Élément de la liste « Qui ramène quoi ? » d'une sortie. */
export interface EventItem {
  id: string;
  label: string;
  createdBy: string | null;
  assignedTo: string | null;
  assignedName: string | null;
  assignedAvatarUrl: string | null;
  done: boolean;
  createdAt: string;
}
