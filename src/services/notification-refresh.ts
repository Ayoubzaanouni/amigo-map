/**
 * Données à recharger à l'arrivée d'une notification, par type.
 *
 * Les notifications arrivent en temps réel (un seul canal). Elles servent de
 * signal pour rafraîchir les écrans concernés, ce qui évite d'interroger le
 * serveur toutes les 30 secondes « au cas où ».
 */
export function queryRootsForNotification(type: string | null | undefined): string[][] {
  switch (type) {
    case 'trip':
      return [['trips'], ['live']];
    case 'sos':
    case 'sos_resolved':
      return [['safety'], ['live']];
    case 'emergency_contact_added':
      return [['safety']];
    case 'friend_request':
      return [['friends']];
    case 'friend_request_accepted':
      return [['friends'], ['status']];
    case 'friend_status':
      return [['status']];
    case 'location_share_started':
    case 'location_share_ended':
    case 'location_lost':
    case 'low_battery':
      return [['live']];
    case 'check_in':
    case 'check_in_request':
      return [['check-ins']];
    case 'place_arrival':
    case 'place_departure':
      return [['saved-places']];
    case 'event_invitation':
    case 'event_response':
    case 'event_updated':
    case 'event_cancelled':
    case 'event_reminder':
      return [['events'], ['event-items']];
    case 'expense_added':
      return [['expenses']];
    case 'group_invitation':
    case 'group_invitation_accepted':
      return [['groups'], ['friends']];
    default:
      return [];
  }
}
