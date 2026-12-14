import type { NotificationType } from './types';

/** Libellés des préférences, dans l'ordre d'affichage. */
export const NOTIFICATION_TYPE_LABELS: readonly { type: NotificationType; label: string }[] = [
  { type: 'group_invitation', label: 'Invitation à rejoindre un groupe' },
  { type: 'group_invitation_accepted', label: 'Invitation acceptée' },
  { type: 'event_invitation', label: 'Invitation à une sortie' },
  { type: 'event_response', label: 'Nouvelle réponse à une sortie' },
  { type: 'event_updated', label: 'Modification d’une sortie' },
  { type: 'event_cancelled', label: 'Annulation d’une sortie' },
  { type: 'event_reminder', label: 'Rappels avant une sortie' },
  { type: 'chat_message', label: 'Nouveau message' },
  { type: 'expense_added', label: 'Nouvelle dépense partagée' },
  { type: 'sos_resolved', label: 'Fin d’une alerte SOS d’un proche' },
  { type: 'emergency_contact_added', label: 'Choisi·e comme contact d’urgence' },
  { type: 'place_arrival', label: 'Arrivée d’un ami à un lieu' },
  { type: 'place_departure', label: 'Départ d’un ami d’un lieu' },
  { type: 'friend_status', label: 'Statut d’un ami (« dispo pour un verre »…)' },
  { type: 'check_in', label: 'Check-in d’un ami (« bien arrivé »…)' },
  { type: 'check_in_request', label: 'Demande de nouvelles' },
  { type: 'trip', label: 'Trajet « Je rentre » d’un proche (départ, arrivée, retard)' },
  { type: 'location_lost', label: 'Position d’un proche perdue ou retrouvée' },
  { type: 'low_battery', label: 'Batterie faible d’un ami qui partage sa position' },
  { type: 'location_share_started', label: 'Début d’un partage de position' },
  { type: 'location_share_ended', label: 'Fin d’un partage de position' },
];
