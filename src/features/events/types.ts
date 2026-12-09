export type RsvpStatus = 'pending' | 'accepted' | 'declined' | 'maybe';
export type ParticipantStatus = RsvpStatus | 'organizer';

export interface EventPlace {
  name: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
}

export interface EventSummary {
  id: string;
  title: string;
  place: EventPlace;
  startsAt: string;
  endsAt: string | null;
  cancelled: boolean;
  organizerId: string;
  organizerName: string;
  organizerAvatarUrl: string | null;
  groupId: string | null;
  groupName: string | null;
  groupColor: string | null;
  myStatus: ParticipantStatus;
  counts: { accepted: number; maybe: number; declined: number; pending: number };
}

export interface EventDetail extends Omit<EventSummary, 'counts'> {
  description: string | null;
  extraInfo: string | null;
}

export interface EventParticipant {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  status: ParticipantStatus;
}

export interface EventInput {
  title: string;
  description: string | null;
  place: EventPlace;
  startsAt: Date;
  endsAt: Date | null;
  extraInfo: string | null;
}

export interface EventInvitees {
  recipientIds: string[];
  groupId: string | null;
  wholeGroup: boolean;
}
