import { AppError } from '@/errors';
import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import type {
  EventDetail,
  EventInput,
  EventInvitees,
  EventParticipant,
  EventSummary,
  ParticipantStatus,
  RsvpStatus,
} from '../types';

export interface EventsRepository {
  listMyEvents(past: boolean): Promise<EventSummary[]>;
  getEvent(eventId: string): Promise<EventDetail | null>;
  listParticipants(eventId: string): Promise<EventParticipant[]>;
  createEvent(input: EventInput, invitees: EventInvitees): Promise<string>;
  updateEvent(eventId: string, input: EventInput): Promise<void>;
  invite(eventId: string, invitees: EventInvitees): Promise<number>;
  respond(eventId: string, status: Exclude<RsvpStatus, 'pending'>): Promise<void>;
  cancel(eventId: string): Promise<void>;
  remove(eventId: string): Promise<void>;
}

const eventArgs = (input: EventInput) => ({
  p_title: input.title,
  p_starts_at: input.startsAt.toISOString(),
  p_description: input.description ?? undefined,
  p_place_name: input.place.name ?? undefined,
  p_address: input.place.address ?? undefined,
  p_lat: input.place.lat ?? undefined,
  p_lng: input.place.lng ?? undefined,
  p_ends_at: input.endsAt?.toISOString() ?? undefined,
  p_extra_info: input.extraInfo ?? undefined,
});

export function createEventsRepository(getClient: () => AppSupabaseClient): EventsRepository {
  return {
    async listMyEvents(past) {
      const rows = await unwrap(() => getClient().rpc('list_my_events', { p_past: past }));
      return (rows ?? []).map((r) => ({
        id: r.id,
        title: r.title,
        place: { name: r.place_name, address: r.address, lat: r.lat, lng: r.lng },
        startsAt: r.starts_at,
        endsAt: r.ends_at,
        cancelled: r.status === 'cancelled',
        organizerId: r.organizer_id,
        organizerName: r.organizer_name,
        organizerAvatarUrl: publicStorageUrl('avatars', r.organizer_avatar_path),
        groupId: r.group_id,
        groupName: r.group_name,
        groupColor: r.group_color,
        myStatus: r.my_status as ParticipantStatus,
        counts: {
          accepted: r.accepted_count,
          maybe: r.maybe_count,
          declined: r.declined_count,
          pending: r.pending_count,
        },
      }));
    },

    async getEvent(eventId) {
      const rows = await unwrap(() => getClient().rpc('get_event', { p_event_id: eventId }));
      const r = rows?.[0];
      if (!r) return null;
      return {
        id: r.id,
        title: r.title,
        description: r.description,
        extraInfo: r.extra_info,
        place: { name: r.place_name, address: r.address, lat: r.lat, lng: r.lng },
        startsAt: r.starts_at,
        endsAt: r.ends_at,
        cancelled: r.status === 'cancelled',
        organizerId: r.organizer_id,
        organizerName: r.organizer_name,
        organizerAvatarUrl: publicStorageUrl('avatars', r.organizer_avatar_path),
        groupId: r.group_id,
        groupName: r.group_name,
        groupColor: r.group_color,
        myStatus: r.my_status as ParticipantStatus,
      };
    },

    async listParticipants(eventId) {
      const rows = await unwrap(() =>
        getClient().rpc('list_event_participants', { p_event_id: eventId }),
      );
      return (rows ?? []).map((r) => ({
        userId: r.user_id,
        username: r.username,
        displayName: r.display_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
        status: r.status as ParticipantStatus,
      }));
    },

    async createEvent(input, invitees) {
      const id = await unwrap(() =>
        getClient().rpc('create_event', {
          ...eventArgs(input),
          p_group_id: invitees.groupId ?? undefined,
          p_invitee_ids: invitees.recipientIds,
          p_invite_whole_group: invitees.wholeGroup,
        }),
      );
      if (typeof id !== 'string') throw new AppError('unknown');
      return id;
    },

    async updateEvent(eventId, input) {
      await unwrap(() =>
        getClient().rpc('update_event', { p_event_id: eventId, ...eventArgs(input) }),
      );
    },

    async invite(eventId, invitees) {
      const added = await unwrap(() =>
        getClient().rpc('invite_to_event', {
          p_event_id: eventId,
          p_invitee_ids: invitees.recipientIds,
          p_whole_group_id: invitees.wholeGroup ? (invitees.groupId ?? undefined) : undefined,
        }),
      );
      return typeof added === 'number' ? added : 0;
    },

    async respond(eventId, status) {
      await unwrap(() =>
        getClient().rpc('respond_to_event', { p_event_id: eventId, p_status: status }),
      );
    },

    async cancel(eventId) {
      await unwrap(() => getClient().rpc('cancel_event', { p_event_id: eventId }));
    },

    async remove(eventId) {
      await unwrap(() => getClient().rpc('delete_event', { p_event_id: eventId }));
    },
  };
}

export const eventsRepository: EventsRepository = createEventsRepository(getSupabase);
