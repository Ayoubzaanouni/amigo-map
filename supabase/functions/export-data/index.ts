import '@supabase/functions-js/edge-runtime.d.ts';

import {
  createUserClient,
  getUserIdFromToken,
  listUserStoragePaths,
  USER_FILE_BUCKETS,
} from '../_shared/supabase.ts';
import { createExportDataHandler } from './handler.ts';

Deno.serve(
  createExportDataHandler({
    getUserId: getUserIdFromToken,
    now: () => new Date(),
    // Lecture avec le client de l'utilisateur : la RLS garantit qu'il
    // n'exporte que ses propres données.
    async collect(accessToken, userId) {
      const client = createUserClient(accessToken);

      const { data: auth, error: authError } = await client.auth.getUser(accessToken);
      if (authError) throw authError;

      const { data: profile, error: profileError } = await client
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (profileError) throw profileError;

      const rpc = async (name: string) => {
        const { data, error } = await client.rpc(name);
        if (error) throw error;
        return data ?? [];
      };
      const friendships = await rpc('list_my_friendships');
      const groups = await rpc('list_my_groups');
      const groupInvitations = await rpc('list_my_group_invitations');
      const locationGrants = await rpc('list_my_location_grants');
      const activeLocationShares = await rpc('list_my_active_shares');
      const inviteLinks = await rpc('list_my_invite_links');
      const blockedUsers = await rpc('list_blocked_users');
      const select = async (table: string, column = 'user_id') => {
        const { data, error } = await client.from(table).select('*').eq(column, userId);
        if (error) throw error;
        return data ?? [];
      };
      const eventsOrganized = await select('events', 'organizer_id');
      const eventInvitations = await select('event_invitations', 'invitee_id');
      const eventItemsAdded = await select('event_items', 'created_by');
      const eventItemsAssigned = await select('event_items', 'assigned_to');
      const notifications = await select('notifications');
      const notificationPreferences = await select('notification_preferences');
      const devices = await select('devices');
      const messagesSent = await select('messages', 'sender_id');
      const messageReactions = await select('message_reactions');
      const pollsCreated = await select('polls', 'created_by');
      const pollVotes = await select('poll_votes');
      const checkInsSent = await select('check_ins');
      const emergencyContacts = await select('emergency_contacts', 'owner_id');
      const sosAlerts = await select('sos_alerts');
      const savedPlaces = await select('saved_places', 'owner_id');
      const status = await select('user_statuses');
      const trips = await select('trips', 'owner_id');
      const bubble = await select('location_bubbles');
      const locationHistorySettings = await select('location_history_settings');
      // L'API renvoie 1000 lignes au plus : l'historique est lu par pages.
      const locationHistory: unknown[] = [];
      let page: unknown[] = [];
      do {
        const from = locationHistory.length;
        const { data, error } = await client
          .from('location_history')
          .select('lat, lng, accuracy_m, arrived_at, left_at')
          .eq('user_id', userId)
          .order('arrived_at')
          .range(from, from + 999);
        if (error) throw error;
        page = data ?? [];
        locationHistory.push(...page);
      } while (page.length === 1000);
      const expensesPaid = await select('expenses', 'paid_by');
      const expenseShares = await select('expense_shares');
      const settlementsSent = await select('expense_settlements', 'from_user');
      const settlementsReceived = await select('expense_settlements', 'to_user');
      const { data: location, error: locationError } = await client
        .from('locations')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      if (locationError) throw locationError;

      const files: Record<string, string[]> = {};
      for (const bucket of USER_FILE_BUCKETS) {
        files[bucket] = await listUserStoragePaths(client, bucket, userId);
      }

      return {
        account: {
          email: auth.user.email,
          created_at: auth.user.created_at,
          last_sign_in_at: auth.user.last_sign_in_at,
          providers: auth.user.app_metadata?.providers ?? [],
        },
        profile,
        friendships,
        groups,
        group_invitations: groupInvitations,
        location,
        location_grants: locationGrants,
        active_location_shares: activeLocationShares,
        invite_links: inviteLinks,
        blocked_users: blockedUsers,
        events_organized: eventsOrganized,
        event_invitations: eventInvitations,
        event_items: { added: eventItemsAdded, assigned: eventItemsAssigned },
        notifications,
        notification_preferences: notificationPreferences,
        devices,
        messages_sent: messagesSent,
        message_reactions: messageReactions,
        polls_created: pollsCreated,
        poll_votes: pollVotes,
        check_ins_sent: checkInsSent,
        emergency_contacts: emergencyContacts,
        sos_alerts: sosAlerts,
        saved_places: savedPlaces,
        status,
        trips,
        bubble,
        location_history: { settings: locationHistorySettings, points: locationHistory },
        expenses_paid: expensesPaid,
        expense_shares: expenseShares,
        expense_settlements: { sent: settlementsSent, received: settlementsReceived },
        files,
      };
    },
  }),
);
