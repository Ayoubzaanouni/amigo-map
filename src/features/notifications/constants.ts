import type { NotificationType } from './types';

/** Libellés des préférences, dans l'ordre d'affichage. */
export const NOTIFICATION_TYPE_LABELS: readonly { type: NotificationType; label: string }[] = [
  { type: 'friend_request', label: 'Demande d’ami' },
  { type: 'friend_request_accepted', label: 'Nouvel ami' },
  { type: 'group_invitation', label: 'Invitation à un groupe' },
  { type: 'group_invitation_accepted', label: 'Invitation acceptée' },
  { type: 'event_invitation', label: 'Invitation à une sortie' },
  { type: 'event_response', label: 'Réponse à une sortie' },
  { type: 'event_updated', label: 'Modification d’une sortie' },
  { type: 'event_cancelled', label: 'Annulation d’une sortie' },
  { type: 'event_reminder', label: 'Rappel de sortie' },
  { type: 'chat_message', label: 'Message' },
  { type: 'expense_added', label: 'Dépense partagée' },
  { type: 'sos_resolved', label: 'Fin d’une alerte SOS' },
  { type: 'emergency_contact_added', label: 'Ajout comme contact d’urgence' },
  { type: 'place_arrival', label: 'Arrivée d’un ami à un lieu' },
  { type: 'place_departure', label: 'Départ d’un ami d’un lieu' },
  { type: 'friend_status', label: 'Statut d’un ami' },
  { type: 'check_in', label: 'Check-in d’un ami' },
  { type: 'check_in_request', label: 'Demande de nouvelles' },
  { type: 'trip', label: 'Trajet d’un proche' },
  { type: 'location_lost', label: 'Position perdue ou retrouvée' },
  { type: 'low_battery', label: 'Batterie faible d’un ami' },
  { type: 'location_share_started', label: 'Début d’un partage' },
  { type: 'location_share_ended', label: 'Fin d’un partage' },
];
