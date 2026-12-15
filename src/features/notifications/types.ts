export type NotificationType =
  | 'group_invitation'
  | 'group_invitation_accepted'
  | 'event_invitation'
  | 'event_response'
  | 'event_updated'
  | 'event_cancelled'
  | 'event_reminder'
  | 'chat_message'
  | 'location_share_started'
  | 'location_share_ended'
  | 'expense_added'
  | 'low_battery'
  | 'check_in'
  | 'check_in_request'
  | 'sos'
  | 'sos_resolved'
  | 'emergency_contact_added'
  | 'place_arrival'
  | 'place_departure'
  | 'friend_status'
  | 'location_lost'
  | 'trip'
  | 'friend_request'
  | 'friend_request_accepted';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}
