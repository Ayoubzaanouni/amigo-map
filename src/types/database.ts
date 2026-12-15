export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      check_in_recipients: {
        Row: {
          check_in_id: string;
          recipient_id: string;
        };
        ComputedFields: never;
        Insert: {
          check_in_id: string;
          recipient_id: string;
        };
        Update: {
          check_in_id?: string;
          recipient_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'check_in_recipients_check_in_id_fkey';
            columns: ['check_in_id'];
            isOneToOne: false;
            referencedRelation: 'check_ins';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'check_in_recipients_recipient_id_fkey';
            columns: ['recipient_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      check_ins: {
        Row: {
          accuracy_m: number | null;
          created_at: string;
          id: string;
          kind: string;
          lat: number | null;
          lng: number | null;
          message: string | null;
          place_label: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accuracy_m?: number | null;
          created_at?: string;
          id?: string;
          kind: string;
          lat?: number | null;
          lng?: number | null;
          message?: string | null;
          place_label?: string | null;
          user_id: string;
        };
        Update: {
          accuracy_m?: number | null;
          created_at?: string;
          id?: string;
          kind?: string;
          lat?: number | null;
          lng?: number | null;
          message?: string | null;
          place_label?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'check_ins_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      conversation_members: {
        Row: {
          conversation_id: string;
          joined_at: string;
          last_read_at: string;
          muted: boolean;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          joined_at?: string;
          last_read_at?: string;
          muted?: boolean;
          user_id: string;
        };
        Update: {
          conversation_id?: string;
          joined_at?: string;
          last_read_at?: string;
          muted?: boolean;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'conversation_members_conversation_id_fkey';
            columns: ['conversation_id'];
            isOneToOne: false;
            referencedRelation: 'conversations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'conversation_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      conversations: {
        Row: {
          created_at: string;
          direct_key: string | null;
          event_id: string | null;
          group_id: string | null;
          id: string;
          last_message_at: string | null;
          title: string;
          type: Database['public']['Enums']['conversation_type'];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          direct_key?: string | null;
          event_id?: string | null;
          group_id?: string | null;
          id?: string;
          last_message_at?: string | null;
          title: string;
          type: Database['public']['Enums']['conversation_type'];
        };
        Update: {
          created_at?: string;
          direct_key?: string | null;
          event_id?: string | null;
          group_id?: string | null;
          id?: string;
          last_message_at?: string | null;
          title?: string;
          type?: Database['public']['Enums']['conversation_type'];
        };
        Relationships: [
          {
            foreignKeyName: 'conversations_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: true;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'conversations_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: true;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
        ];
      };
      devices: {
        Row: {
          app_version: string | null;
          created_at: string;
          expo_push_token: string;
          id: string;
          last_seen_at: string;
          platform: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          app_version?: string | null;
          created_at?: string;
          expo_push_token: string;
          id?: string;
          last_seen_at?: string;
          platform: string;
          user_id: string;
        };
        Update: {
          app_version?: string | null;
          created_at?: string;
          expo_push_token?: string;
          id?: string;
          last_seen_at?: string;
          platform?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'devices_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      emergency_contacts: {
        Row: {
          contact_id: string;
          created_at: string;
          owner_id: string;
        };
        ComputedFields: never;
        Insert: {
          contact_id: string;
          created_at?: string;
          owner_id: string;
        };
        Update: {
          contact_id?: string;
          created_at?: string;
          owner_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'emergency_contacts_contact_id_fkey';
            columns: ['contact_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'emergency_contacts_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      event_invitations: {
        Row: {
          event_id: string;
          invited_at: string;
          invitee_id: string;
          responded_at: string | null;
          status: Database['public']['Enums']['rsvp_status'];
        };
        ComputedFields: never;
        Insert: {
          event_id: string;
          invited_at?: string;
          invitee_id: string;
          responded_at?: string | null;
          status?: Database['public']['Enums']['rsvp_status'];
        };
        Update: {
          event_id?: string;
          invited_at?: string;
          invitee_id?: string;
          responded_at?: string | null;
          status?: Database['public']['Enums']['rsvp_status'];
        };
        Relationships: [
          {
            foreignKeyName: 'event_invitations_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'event_invitations_invitee_id_fkey';
            columns: ['invitee_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      event_items: {
        Row: {
          assigned_to: string | null;
          created_at: string;
          created_by: string | null;
          done: boolean;
          event_id: string;
          id: string;
          label: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_to?: string | null;
          created_at?: string;
          created_by?: string | null;
          done?: boolean;
          event_id: string;
          id?: string;
          label: string;
        };
        Update: {
          assigned_to?: string | null;
          created_at?: string;
          created_by?: string | null;
          done?: boolean;
          event_id?: string;
          id?: string;
          label?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'event_items_assigned_to_fkey';
            columns: ['assigned_to'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'event_items_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'event_items_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
        ];
      };
      events: {
        Row: {
          address: string | null;
          created_at: string;
          description: string | null;
          ends_at: string | null;
          extra_info: string | null;
          group_id: string | null;
          id: string;
          lat: number | null;
          lng: number | null;
          organizer_id: string;
          place_name: string | null;
          reminder_day_sent_at: string | null;
          reminder_hour_sent_at: string | null;
          starts_at: string;
          status: Database['public']['Enums']['event_status'];
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          created_at?: string;
          description?: string | null;
          ends_at?: string | null;
          extra_info?: string | null;
          group_id?: string | null;
          id?: string;
          lat?: number | null;
          lng?: number | null;
          organizer_id: string;
          place_name?: string | null;
          reminder_day_sent_at?: string | null;
          reminder_hour_sent_at?: string | null;
          starts_at: string;
          status?: Database['public']['Enums']['event_status'];
          title: string;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          created_at?: string;
          description?: string | null;
          ends_at?: string | null;
          extra_info?: string | null;
          group_id?: string | null;
          id?: string;
          lat?: number | null;
          lng?: number | null;
          organizer_id?: string;
          place_name?: string | null;
          reminder_day_sent_at?: string | null;
          reminder_hour_sent_at?: string | null;
          starts_at?: string;
          status?: Database['public']['Enums']['event_status'];
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'events_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'events_organizer_id_fkey';
            columns: ['organizer_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      expense_books: {
        Row: {
          created_at: string;
          created_by: string | null;
          currency: string;
          event_id: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          event_id: string;
          id?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          event_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'expense_books_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'expense_books_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: true;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
        ];
      };
      expense_settlements: {
        Row: {
          amount_cents: number;
          book_id: string;
          created_at: string;
          created_by: string | null;
          from_user: string;
          id: string;
          to_user: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          book_id: string;
          created_at?: string;
          created_by?: string | null;
          from_user: string;
          id?: string;
          to_user: string;
        };
        Update: {
          amount_cents?: number;
          book_id?: string;
          created_at?: string;
          created_by?: string | null;
          from_user?: string;
          id?: string;
          to_user?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'expense_settlements_book_id_fkey';
            columns: ['book_id'];
            isOneToOne: false;
            referencedRelation: 'expense_books';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'expense_settlements_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'expense_settlements_from_user_fkey';
            columns: ['from_user'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'expense_settlements_to_user_fkey';
            columns: ['to_user'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      expense_shares: {
        Row: {
          amount_cents: number;
          expense_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          expense_id: string;
          user_id: string;
        };
        Update: {
          amount_cents?: number;
          expense_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'expense_shares_expense_id_fkey';
            columns: ['expense_id'];
            isOneToOne: false;
            referencedRelation: 'expenses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'expense_shares_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      expenses: {
        Row: {
          amount_cents: number;
          book_id: string;
          category: Database['public']['Enums']['expense_category'];
          created_at: string;
          created_by: string | null;
          id: string;
          paid_by: string;
          spent_on: string;
          split_mode: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          book_id: string;
          category?: Database['public']['Enums']['expense_category'];
          created_at?: string;
          created_by?: string | null;
          id?: string;
          paid_by: string;
          spent_on?: string;
          split_mode?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          amount_cents?: number;
          book_id?: string;
          category?: Database['public']['Enums']['expense_category'];
          created_at?: string;
          created_by?: string | null;
          id?: string;
          paid_by?: string;
          spent_on?: string;
          split_mode?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'expenses_book_id_fkey';
            columns: ['book_id'];
            isOneToOne: false;
            referencedRelation: 'expense_books';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'expenses_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'expenses_paid_by_fkey';
            columns: ['paid_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      friendships: {
        Row: {
          created_at: string;
          requested_by: string;
          responded_at: string | null;
          status: Database['public']['Enums']['friendship_status'];
          user_a: string;
          user_b: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          requested_by: string;
          responded_at?: string | null;
          status?: Database['public']['Enums']['friendship_status'];
          user_a: string;
          user_b: string;
        };
        Update: {
          created_at?: string;
          requested_by?: string;
          responded_at?: string | null;
          status?: Database['public']['Enums']['friendship_status'];
          user_a?: string;
          user_b?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'friendships_requested_by_fkey';
            columns: ['requested_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'friendships_user_a_fkey';
            columns: ['user_a'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'friendships_user_b_fkey';
            columns: ['user_b'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      geocode_cache: {
        Row: {
          cache_key: string;
          created_at: string;
          provider: string;
          results: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          cache_key: string;
          created_at?: string;
          provider: string;
          results: NonNullable<Json>;
        };
        Update: {
          cache_key?: string;
          created_at?: string;
          provider?: string;
          results?: NonNullable<Json>;
        };
        Relationships: [];
      };
      geocode_rate_limits: {
        Row: {
          request_count: number;
          user_id: string;
          window_start: string;
        };
        ComputedFields: never;
        Insert: {
          request_count?: number;
          user_id: string;
          window_start?: string;
        };
        Update: {
          request_count?: number;
          user_id?: string;
          window_start?: string;
        };
        Relationships: [];
      };
      group_invitations: {
        Row: {
          created_at: string;
          expires_at: string;
          group_id: string;
          id: string;
          invitee_id: string;
          inviter_id: string | null;
          responded_at: string | null;
          status: Database['public']['Enums']['invitation_status'];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expires_at?: string;
          group_id: string;
          id?: string;
          invitee_id: string;
          inviter_id?: string | null;
          responded_at?: string | null;
          status?: Database['public']['Enums']['invitation_status'];
        };
        Update: {
          created_at?: string;
          expires_at?: string;
          group_id?: string;
          id?: string;
          invitee_id?: string;
          inviter_id?: string | null;
          responded_at?: string | null;
          status?: Database['public']['Enums']['invitation_status'];
        };
        Relationships: [
          {
            foreignKeyName: 'group_invitations_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'group_invitations_invitee_id_fkey';
            columns: ['invitee_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'group_invitations_inviter_id_fkey';
            columns: ['inviter_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      group_members: {
        Row: {
          group_id: string;
          joined_at: string;
          role: Database['public']['Enums']['group_role'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          group_id: string;
          joined_at?: string;
          role?: Database['public']['Enums']['group_role'];
          user_id: string;
        };
        Update: {
          group_id?: string;
          joined_at?: string;
          role?: Database['public']['Enums']['group_role'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'group_members_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'group_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      groups: {
        Row: {
          avatar_path: string | null;
          color: string;
          created_at: string;
          created_by: string | null;
          description: string | null;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          color?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          avatar_path?: string | null;
          color?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'groups_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      invite_links: {
        Row: {
          created_at: string;
          created_by: string;
          event_id: string | null;
          expires_at: string;
          group_id: string | null;
          kind: Database['public']['Enums']['invite_kind'];
          revoked_at: string | null;
          token: string;
          use_count: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          event_id?: string | null;
          expires_at?: string;
          group_id?: string | null;
          kind: Database['public']['Enums']['invite_kind'];
          revoked_at?: string | null;
          token: string;
          use_count?: number;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          event_id?: string | null;
          expires_at?: string;
          group_id?: string | null;
          kind?: Database['public']['Enums']['invite_kind'];
          revoked_at?: string | null;
          token?: string;
          use_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'invite_links_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'invite_links_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'invite_links_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
        ];
      };
      live_positions: {
        Row: {
          accuracy_m: number | null;
          battery_charging: boolean | null;
          battery_level: number | null;
          heading: number | null;
          lat: number;
          lng: number;
          lost_notified_at: string | null;
          recorded_at: string;
          speed: number | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accuracy_m?: number | null;
          battery_charging?: boolean | null;
          battery_level?: number | null;
          heading?: number | null;
          lat: number;
          lng: number;
          lost_notified_at?: string | null;
          recorded_at: string;
          speed?: number | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          accuracy_m?: number | null;
          battery_charging?: boolean | null;
          battery_level?: number | null;
          heading?: number | null;
          lat?: number;
          lng?: number;
          lost_notified_at?: string | null;
          recorded_at?: string;
          speed?: number | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'live_positions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      location_bubbles: {
        Row: {
          center_lat: number;
          center_lng: number;
          created_at: string;
          expires_at: string;
          radius_m: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          center_lat: number;
          center_lng: number;
          created_at?: string;
          expires_at: string;
          radius_m: number;
          user_id: string;
        };
        Update: {
          center_lat?: number;
          center_lng?: number;
          created_at?: string;
          expires_at?: string;
          radius_m?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'location_bubbles_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      location_grants: {
        Row: {
          created_at: string;
          grantee_group_id: string | null;
          grantee_user_id: string | null;
          id: string;
          owner_id: string;
          precision_level: Database['public']['Enums']['location_precision'];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          grantee_group_id?: string | null;
          grantee_user_id?: string | null;
          id?: string;
          owner_id: string;
          precision_level?: Database['public']['Enums']['location_precision'];
        };
        Update: {
          created_at?: string;
          grantee_group_id?: string | null;
          grantee_user_id?: string | null;
          id?: string;
          owner_id?: string;
          precision_level?: Database['public']['Enums']['location_precision'];
        };
        Relationships: [
          {
            foreignKeyName: 'location_grants_grantee_group_id_fkey';
            columns: ['grantee_group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'location_grants_grantee_user_id_fkey';
            columns: ['grantee_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'location_grants_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      location_history: {
        Row: {
          accuracy_m: number | null;
          arrived_at: string;
          id: number;
          in_bubble: boolean;
          lat: number;
          left_at: string;
          lng: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accuracy_m?: number | null;
          arrived_at: string;
          id?: never;
          in_bubble?: boolean;
          lat: number;
          left_at: string;
          lng: number;
          user_id: string;
        };
        Update: {
          accuracy_m?: number | null;
          arrived_at?: string;
          id?: never;
          in_bubble?: boolean;
          lat?: number;
          left_at?: string;
          lng?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'location_history_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      location_history_settings: {
        Row: {
          created_at: string;
          retention_days: number;
          share_trail: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          retention_days?: number;
          share_trail?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          retention_days?: number;
          share_trail?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'location_history_settings_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      location_share_recipients: {
        Row: {
          recipient_id: string;
          share_id: string;
        };
        ComputedFields: never;
        Insert: {
          recipient_id: string;
          share_id: string;
        };
        Update: {
          recipient_id?: string;
          share_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'location_share_recipients_recipient_id_fkey';
            columns: ['recipient_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'location_share_recipients_share_id_fkey';
            columns: ['share_id'];
            isOneToOne: false;
            referencedRelation: 'location_shares';
            referencedColumns: ['id'];
          },
        ];
      };
      location_shares: {
        Row: {
          end_notified_at: string | null;
          expires_at: string | null;
          id: string;
          owner_id: string;
          source_group_id: string | null;
          started_at: string;
          stopped_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          end_notified_at?: string | null;
          expires_at?: string | null;
          id?: string;
          owner_id: string;
          source_group_id?: string | null;
          started_at?: string;
          stopped_at?: string | null;
        };
        Update: {
          end_notified_at?: string | null;
          expires_at?: string | null;
          id?: string;
          owner_id?: string;
          source_group_id?: string | null;
          started_at?: string;
          stopped_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'location_shares_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'location_shares_source_group_id_fkey';
            columns: ['source_group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
        ];
      };
      locations: {
        Row: {
          address_line: string | null;
          city: string;
          city_lat: number;
          city_lng: number;
          country: string;
          country_code: string | null;
          precise_lat: number | null;
          precise_lng: number | null;
          region: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          address_line?: string | null;
          city: string;
          city_lat: number;
          city_lng: number;
          country: string;
          country_code?: string | null;
          precise_lat?: number | null;
          precise_lng?: number | null;
          region?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          address_line?: string | null;
          city?: string;
          city_lat?: number;
          city_lng?: number;
          country?: string;
          country_code?: string | null;
          precise_lat?: number | null;
          precise_lng?: number | null;
          region?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'locations_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      locked_accounts: {
        Row: {
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      message_reactions: {
        Row: {
          created_at: string;
          emoji: string;
          message_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          emoji: string;
          message_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          emoji?: string;
          message_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'message_reactions_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'message_reactions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      messages: {
        Row: {
          body: string | null;
          conversation_id: string;
          created_at: string;
          deleted_at: string | null;
          hidden_at: string | null;
          id: string;
          image_path: string | null;
          kind: Database['public']['Enums']['message_kind'];
          reply_to_id: string | null;
          sender_id: string | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          conversation_id: string;
          created_at?: string;
          deleted_at?: string | null;
          hidden_at?: string | null;
          id?: string;
          image_path?: string | null;
          kind?: Database['public']['Enums']['message_kind'];
          reply_to_id?: string | null;
          sender_id?: string | null;
          updated_at?: string | null;
        };
        Update: {
          body?: string | null;
          conversation_id?: string;
          created_at?: string;
          deleted_at?: string | null;
          hidden_at?: string | null;
          id?: string;
          image_path?: string | null;
          kind?: Database['public']['Enums']['message_kind'];
          reply_to_id?: string | null;
          sender_id?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'messages_conversation_id_fkey';
            columns: ['conversation_id'];
            isOneToOne: false;
            referencedRelation: 'conversations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'messages_reply_to_id_fkey';
            columns: ['reply_to_id'];
            isOneToOne: false;
            referencedRelation: 'messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'messages_sender_id_fkey';
            columns: ['sender_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_preferences: {
        Row: {
          push_enabled: boolean;
          type: Database['public']['Enums']['notification_type'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          push_enabled?: boolean;
          type: Database['public']['Enums']['notification_type'];
          user_id: string;
        };
        Update: {
          push_enabled?: boolean;
          type?: Database['public']['Enums']['notification_type'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_preferences_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          body: string;
          created_at: string;
          data: NonNullable<Json>;
          id: string;
          read_at: string | null;
          title: string;
          type: Database['public']['Enums']['notification_type'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          data?: NonNullable<Json>;
          id?: string;
          read_at?: string | null;
          title: string;
          type: Database['public']['Enums']['notification_type'];
          user_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          data?: NonNullable<Json>;
          id?: string;
          read_at?: string | null;
          title?: string;
          type?: Database['public']['Enums']['notification_type'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      place_alert_recipients: {
        Row: {
          place_id: string;
          recipient_id: string;
        };
        ComputedFields: never;
        Insert: {
          place_id: string;
          recipient_id: string;
        };
        Update: {
          place_id?: string;
          recipient_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'place_alert_recipients_place_id_fkey';
            columns: ['place_id'];
            isOneToOne: false;
            referencedRelation: 'saved_places';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'place_alert_recipients_recipient_id_fkey';
            columns: ['recipient_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      poll_options: {
        Row: {
          id: string;
          label: string;
          poll_id: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          label: string;
          poll_id: string;
          position: number;
        };
        Update: {
          id?: string;
          label?: string;
          poll_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'poll_options_poll_id_fkey';
            columns: ['poll_id'];
            isOneToOne: false;
            referencedRelation: 'polls';
            referencedColumns: ['id'];
          },
        ];
      };
      poll_votes: {
        Row: {
          created_at: string;
          option_id: string;
          poll_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          option_id: string;
          poll_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          option_id?: string;
          poll_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'poll_votes_option_id_fkey';
            columns: ['option_id'];
            isOneToOne: false;
            referencedRelation: 'poll_options';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'poll_votes_poll_id_fkey';
            columns: ['poll_id'];
            isOneToOne: false;
            referencedRelation: 'polls';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'poll_votes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      polls: {
        Row: {
          allow_multiple: boolean;
          closed_at: string | null;
          conversation_id: string;
          created_at: string;
          created_by: string;
          id: string;
          message_id: string;
          question: string;
        };
        ComputedFields: never;
        Insert: {
          allow_multiple?: boolean;
          closed_at?: string | null;
          conversation_id: string;
          created_at?: string;
          created_by: string;
          id?: string;
          message_id: string;
          question: string;
        };
        Update: {
          allow_multiple?: boolean;
          closed_at?: string | null;
          conversation_id?: string;
          created_at?: string;
          created_by?: string;
          id?: string;
          message_id?: string;
          question?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'polls_conversation_id_fkey';
            columns: ['conversation_id'];
            isOneToOne: false;
            referencedRelation: 'conversations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'polls_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'polls_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: true;
            referencedRelation: 'messages';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          bio: string | null;
          created_at: string;
          display_name: string;
          first_name: string | null;
          id: string;
          last_name: string | null;
          profile_visibility: Database['public']['Enums']['profile_visibility'];
          updated_at: string;
          username: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          bio?: string | null;
          created_at?: string;
          display_name: string;
          first_name?: string | null;
          id: string;
          last_name?: string | null;
          profile_visibility?: Database['public']['Enums']['profile_visibility'];
          updated_at?: string;
          username: string;
        };
        Update: {
          avatar_path?: string | null;
          bio?: string | null;
          created_at?: string;
          display_name?: string;
          first_name?: string | null;
          id?: string;
          last_name?: string | null;
          profile_visibility?: Database['public']['Enums']['profile_visibility'];
          updated_at?: string;
          username?: string;
        };
        Relationships: [];
      };
      saved_places: {
        Row: {
          created_at: string;
          emoji: string;
          id: string;
          last_event: string | null;
          last_event_at: string | null;
          lat: number;
          lng: number;
          name: string;
          owner_id: string;
          radius_m: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          emoji?: string;
          id?: string;
          last_event?: string | null;
          last_event_at?: string | null;
          lat: number;
          lng: number;
          name: string;
          owner_id: string;
          radius_m?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          emoji?: string;
          id?: string;
          last_event?: string | null;
          last_event_at?: string | null;
          lat?: number;
          lng?: number;
          name?: string;
          owner_id?: string;
          radius_m?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'saved_places_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      sos_alert_recipients: {
        Row: {
          alert_id: string;
          recipient_id: string;
        };
        ComputedFields: never;
        Insert: {
          alert_id: string;
          recipient_id: string;
        };
        Update: {
          alert_id?: string;
          recipient_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sos_alert_recipients_alert_id_fkey';
            columns: ['alert_id'];
            isOneToOne: false;
            referencedRelation: 'sos_alerts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sos_alert_recipients_recipient_id_fkey';
            columns: ['recipient_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      sos_alerts: {
        Row: {
          accuracy_m: number | null;
          created_at: string;
          id: string;
          lat: number | null;
          lng: number | null;
          message: string | null;
          resolved_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accuracy_m?: number | null;
          created_at?: string;
          id?: string;
          lat?: number | null;
          lng?: number | null;
          message?: string | null;
          resolved_at?: string | null;
          user_id: string;
        };
        Update: {
          accuracy_m?: number | null;
          created_at?: string;
          id?: string;
          lat?: number | null;
          lng?: number | null;
          message?: string | null;
          resolved_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sos_alerts_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      trips: {
        Row: {
          arrived_at: string | null;
          cancelled_at: string | null;
          dest_lat: number;
          dest_lng: number;
          destination_label: string;
          expected_arrival_at: string;
          id: string;
          late_notified_at: string | null;
          owner_id: string;
          share_id: string;
          started_at: string;
        };
        ComputedFields: never;
        Insert: {
          arrived_at?: string | null;
          cancelled_at?: string | null;
          dest_lat: number;
          dest_lng: number;
          destination_label: string;
          expected_arrival_at: string;
          id?: string;
          late_notified_at?: string | null;
          owner_id: string;
          share_id: string;
          started_at?: string;
        };
        Update: {
          arrived_at?: string | null;
          cancelled_at?: string | null;
          dest_lat?: number;
          dest_lng?: number;
          destination_label?: string;
          expected_arrival_at?: string;
          id?: string;
          late_notified_at?: string | null;
          owner_id?: string;
          share_id?: string;
          started_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'trips_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'trips_share_id_fkey';
            columns: ['share_id'];
            isOneToOne: true;
            referencedRelation: 'location_shares';
            referencedColumns: ['id'];
          },
        ];
      };
      user_blocks: {
        Row: {
          blocked_id: string;
          blocker_id: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_id: string;
          blocker_id: string;
          created_at?: string;
        };
        Update: {
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_blocks_blocked_id_fkey';
            columns: ['blocked_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_blocks_blocker_id_fkey';
            columns: ['blocker_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_reports: {
        Row: {
          created_at: string;
          details: string | null;
          id: string;
          message_id: string | null;
          reason: Database['public']['Enums']['report_reason'];
          reported_user_id: string;
          reporter_id: string | null;
          resolved_at: string | null;
          status: Database['public']['Enums']['report_status'];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          details?: string | null;
          id?: string;
          message_id?: string | null;
          reason: Database['public']['Enums']['report_reason'];
          reported_user_id: string;
          reporter_id?: string | null;
          resolved_at?: string | null;
          status?: Database['public']['Enums']['report_status'];
        };
        Update: {
          created_at?: string;
          details?: string | null;
          id?: string;
          message_id?: string | null;
          reason?: Database['public']['Enums']['report_reason'];
          reported_user_id?: string;
          reporter_id?: string | null;
          resolved_at?: string | null;
          status?: Database['public']['Enums']['report_status'];
        };
        Relationships: [
          {
            foreignKeyName: 'user_reports_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_reports_reported_user_id_fkey';
            columns: ['reported_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_reports_reporter_id_fkey';
            columns: ['reporter_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_statuses: {
        Row: {
          emoji: string;
          expires_at: string;
          last_notified_at: string | null;
          text: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          emoji: string;
          expires_at: string;
          last_notified_at?: string | null;
          text?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          emoji?: string;
          expires_at?: string;
          last_notified_at?: string | null;
          text?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_statuses_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_invite: { Args: { p_token: string }; Returns: Json };
      add_emergency_contact: { Args: { p_contact_id: string }; Returns: undefined };
      add_event_item: {
        Args: { p_assign_to_me?: boolean; p_event_id: string; p_label: string };
        Returns: string;
      };
      add_expense: {
        Args: {
          p_amount_cents: number;
          p_amounts?: number[];
          p_beneficiaries: string[];
          p_book_id: string;
          p_category?: Database['public']['Enums']['expense_category'];
          p_paid_by: string;
          p_spent_on?: string;
          p_title: string;
        };
        Returns: string;
      };
      add_settlement: {
        Args: { p_amount_cents: number; p_book_id: string; p_from: string; p_to: string };
        Returns: string;
      };
      are_connected: { Args: { user_a: string; user_b: string }; Returns: boolean };
      are_friends: { Args: { user_a: string; user_b: string }; Returns: boolean };
      block_user: { Args: { p_user_id: string }; Returns: undefined };
      book_event_id: { Args: { p_book_id: string }; Returns: string };
      can_access_chat_folder: { Args: { p_folder: string }; Returns: boolean };
      can_manage_group_folder: { Args: { p_folder: string }; Returns: boolean };
      can_see_live_position: { Args: { p_owner: string; p_viewer?: string }; Returns: boolean };
      can_view_live_position: { Args: { p_owner: string }; Returns: boolean };
      cancel_event: { Args: { p_event_id: string }; Returns: undefined };
      cancel_group_invitation: { Args: { p_invitation_id: string }; Returns: undefined };
      check_lost_positions: { Args: Record<PropertyKey, never>; Returns: number };
      check_trips: { Args: Record<PropertyKey, never>; Returns: undefined };
      claim_event_item: { Args: { p_claim: boolean; p_item_id: string }; Returns: undefined };
      clear_location_history: { Args: Record<PropertyKey, never>; Returns: undefined };
      clear_my_status: { Args: Record<PropertyKey, never>; Returns: undefined };
      close_poll: { Args: { p_poll_id: string }; Returns: undefined };
      create_event: {
        Args: {
          p_address?: string;
          p_description?: string;
          p_ends_at?: string;
          p_extra_info?: string;
          p_group_id?: string;
          p_invite_whole_group?: boolean;
          p_invitee_ids?: string[];
          p_lat?: number;
          p_lng?: number;
          p_place_name?: string;
          p_starts_at: string;
          p_title: string;
        };
        Returns: string;
      };
      create_expense_book: { Args: { p_currency?: string; p_event_id: string }; Returns: string };
      create_group: {
        Args: { p_color?: string; p_description?: string; p_name: string };
        Returns: string;
      };
      create_invite_link: {
        Args: { p_kind: Database['public']['Enums']['invite_kind']; p_target_id?: string };
        Returns: {
          expires_at: string;
          token: string;
        }[];
      };
      create_poll: {
        Args: {
          p_allow_multiple?: boolean;
          p_conversation_id: string;
          p_options: string[];
          p_question: string;
        };
        Returns: string;
      };
      delete_event: { Args: { p_event_id: string }; Returns: undefined };
      delete_event_item: { Args: { p_item_id: string }; Returns: undefined };
      delete_expense: { Args: { p_expense_id: string }; Returns: undefined };
      delete_group: { Args: { p_group_id: string }; Returns: undefined };
      delete_message: { Args: { p_message_id: string }; Returns: string };
      delete_place: { Args: { p_place_id: string }; Returns: undefined };
      delete_settlement: { Args: { p_settlement_id: string }; Returns: undefined };
      extend_trip: { Args: { p_minutes: number; p_trip_id: string }; Returns: undefined };
      find_profile_by_username: {
        Args: { search_username: string };
        Returns: {
          avatar_path: string;
          display_name: string;
          id: string;
          username: string;
        }[];
      };
      finish_trip: { Args: { p_arrived: boolean; p_trip_id: string }; Returns: undefined };
      geocode_rate_hit: { Args: { p_limit?: number; p_user_id: string }; Returns: boolean };
      get_event: {
        Args: { p_event_id: string };
        Returns: {
          address: string;
          description: string;
          ends_at: string;
          extra_info: string;
          group_color: string;
          group_id: string;
          group_name: string;
          id: string;
          lat: number;
          lng: number;
          my_status: string;
          organizer_avatar_path: string;
          organizer_id: string;
          organizer_name: string;
          place_name: string;
          starts_at: string;
          status: Database['public']['Enums']['event_status'];
          title: string;
        }[];
      };
      get_expense_balances: {
        Args: { p_book_id: string };
        Returns: {
          avatar_path: string;
          balance_cents: number;
          display_name: string;
          owed_cents: number;
          paid_cents: number;
          received_cents: number;
          sent_cents: number;
          user_id: string;
        }[];
      };
      get_expense_book: {
        Args: { p_event_id: string };
        Returns: {
          currency: string;
          expense_count: number;
          id: string;
          total_cents: number;
        }[];
      };
      get_invite: {
        Args: { p_token: string };
        Returns: {
          event_id: string;
          event_place: string;
          event_starts_at: string;
          event_title: string;
          group_avatar_path: string;
          group_color: string;
          group_id: string;
          group_member_count: number;
          group_name: string;
          inviter_avatar_path: string;
          inviter_id: string;
          inviter_name: string;
          kind: Database['public']['Enums']['invite_kind'];
          status: string;
        }[];
      };
      get_or_create_direct_conversation: { Args: { p_user_id: string }; Returns: string };
      get_or_create_group_conversation: { Args: { p_group_id: string }; Returns: string };
      get_visible_live_positions: {
        Args: Record<PropertyKey, never>;
        Returns: {
          accuracy_m: number;
          avatar_path: string;
          battery_charging: boolean;
          battery_level: number;
          bubble_expires_at: string;
          bubble_radius_m: number;
          display_name: string;
          expires_at: string;
          lat: number;
          lng: number;
          recorded_at: string;
          trail_visible: boolean;
          user_id: string;
          username: string;
        }[];
      };
      get_visible_locations: {
        Args: { p_group_id?: string };
        Returns: {
          address_line: string;
          avatar_path: string;
          city: string;
          country: string;
          country_code: string;
          display_name: string;
          is_me: boolean;
          lat: number;
          lng: number;
          precision_level: Database['public']['Enums']['location_precision'];
          region: string;
          shared_group_ids: string[];
          updated_at: string;
          user_id: string;
          username: string;
        }[];
      };
      group_role_of: {
        Args: { p_group_id: string; p_user_id?: string };
        Returns: Database['public']['Enums']['group_role'];
      };
      has_active_bubble: { Args: { p_user_id: string }; Returns: boolean };
      invite_to_event: {
        Args: { p_event_id: string; p_invitee_ids?: string[]; p_whole_group_id?: string };
        Returns: number;
      };
      invite_to_group: { Args: { p_group_id: string; p_invitee: string }; Returns: string };
      is_blocked_between: { Args: { user_a: string; user_b: string }; Returns: boolean };
      is_check_in_recipient: { Args: { p_check_in_id: string }; Returns: boolean };
      is_connected_with: { Args: { p_other: string }; Returns: boolean };
      is_conversation_member: { Args: { p_conversation_id: string }; Returns: boolean };
      is_event_organizer: { Args: { p_event_id: string }; Returns: boolean };
      is_event_participant: { Args: { p_event_id: string }; Returns: boolean };
      is_expense_participant: { Args: { p_event_id: string; p_user_id: string }; Returns: boolean };
      is_group_admin: { Args: { p_group_id: string }; Returns: boolean };
      is_group_member: { Args: { p_group_id: string }; Returns: boolean };
      is_share_recipient: { Args: { p_share_id: string }; Returns: boolean };
      is_sos_recipient: { Args: { p_alert_id: string }; Returns: boolean };
      is_username_available: { Args: { candidate: string }; Returns: boolean };
      leave_emergency_contacts: { Args: { p_owner_id: string }; Returns: undefined };
      leave_group: { Args: { p_group_id: string }; Returns: undefined };
      list_blocked_users: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          blocked_at: string;
          display_name: string;
          user_id: string;
          username: string;
        }[];
      };
      list_check_ins: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          created_at: string;
          display_name: string;
          id: string;
          is_mine: boolean;
          kind: string;
          lat: number;
          lng: number;
          message: string;
          place_label: string;
          recipient_names: string[];
          user_id: string;
        }[];
      };
      list_conversation_members: {
        Args: { p_conversation_id: string };
        Returns: {
          avatar_path: string;
          display_name: string;
          event_status: string;
          user_id: string;
          username: string;
        }[];
      };
      list_emergency_contacts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          created_at: string;
          direction: string;
          display_name: string;
          user_id: string;
          username: string;
        }[];
      };
      list_event_items: {
        Args: { p_event_id: string };
        Returns: {
          assigned_avatar_path: string;
          assigned_name: string;
          assigned_to: string;
          created_at: string;
          created_by: string;
          done: boolean;
          id: string;
          label: string;
        }[];
      };
      list_event_participants: {
        Args: { p_event_id: string };
        Returns: {
          avatar_path: string;
          display_name: string;
          responded_at: string;
          status: string;
          user_id: string;
          username: string;
        }[];
      };
      list_expenses: {
        Args: { p_book_id: string };
        Returns: {
          amount_cents: number;
          category: Database['public']['Enums']['expense_category'];
          created_at: string;
          id: string;
          paid_by: string;
          payer_name: string;
          shares: Json;
          spent_on: string;
          split_mode: string;
          title: string;
        }[];
      };
      list_group_members: {
        Args: { p_group_id: string };
        Returns: {
          avatar_path: string;
          display_name: string;
          joined_at: string;
          role: Database['public']['Enums']['group_role'];
          user_id: string;
          username: string;
        }[];
      };
      list_group_pending_invitations: {
        Args: { p_group_id: string };
        Returns: {
          avatar_path: string;
          created_at: string;
          display_name: string;
          id: string;
          invitee_id: string;
          username: string;
        }[];
      };
      list_location_history: {
        Args: { p_from: string; p_to: string; p_user_id: string };
        Returns: {
          accuracy_m: number;
          arrived_at: string;
          id: number;
          lat: number;
          left_at: string;
          lng: number;
        }[];
      };
      list_messages: {
        Args: { p_before?: string; p_conversation_id: string; p_limit?: number };
        Returns: {
          body: string;
          created_at: string;
          deleted_at: string;
          id: string;
          image_path: string;
          kind: Database['public']['Enums']['message_kind'];
          poll: Json;
          reactions: Json;
          reply_body: string;
          reply_kind: Database['public']['Enums']['message_kind'];
          reply_sender_name: string;
          reply_to_id: string;
          sender_avatar_path: string;
          sender_id: string;
          sender_name: string;
        }[];
      };
      list_my_active_shares: {
        Args: Record<PropertyKey, never>;
        Returns: {
          expires_at: string;
          group_name: string;
          id: string;
          recipient_count: number;
          recipient_names: string[];
          source_group_id: string;
          started_at: string;
        }[];
      };
      list_my_conversations: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_bucket: string;
          avatar_path: string;
          event_cancelled: boolean;
          event_id: string;
          event_starts_at: string;
          group_color: string;
          group_id: string;
          id: string;
          last_message_at: string;
          last_message_body: string;
          last_message_kind: Database['public']['Enums']['message_kind'];
          last_sender_name: string;
          member_count: number;
          muted: boolean;
          peer_user_id: string;
          title: string;
          type: Database['public']['Enums']['conversation_type'];
          unread_count: number;
        }[];
      };
      list_my_events: {
        Args: { p_past?: boolean };
        Returns: {
          accepted_count: number;
          address: string;
          declined_count: number;
          ends_at: string;
          group_color: string;
          group_id: string;
          group_name: string;
          id: string;
          lat: number;
          lng: number;
          maybe_count: number;
          my_status: string;
          organizer_avatar_path: string;
          organizer_id: string;
          organizer_name: string;
          pending_count: number;
          place_name: string;
          starts_at: string;
          status: Database['public']['Enums']['event_status'];
          title: string;
        }[];
      };
      list_my_friendships: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          created_at: string;
          direction: string;
          display_name: string;
          status: Database['public']['Enums']['friendship_status'];
          user_id: string;
          username: string;
        }[];
      };
      list_my_group_invitations: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          group_avatar_path: string;
          group_color: string;
          group_id: string;
          group_name: string;
          id: string;
          inviter_display_name: string;
          member_count: number;
        }[];
      };
      list_my_groups: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          color: string;
          created_at: string;
          description: string;
          id: string;
          member_count: number;
          my_role: Database['public']['Enums']['group_role'];
          name: string;
        }[];
      };
      list_my_invite_links: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          event_id: string;
          expires_at: string;
          group_id: string;
          kind: Database['public']['Enums']['invite_kind'];
          revoked_at: string;
          token: string;
          use_count: number;
        }[];
      };
      list_my_location_grants: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          color: string;
          created_at: string;
          grantee_group_id: string;
          grantee_user_id: string;
          id: string;
          label: string;
          precision_level: Database['public']['Enums']['location_precision'];
        }[];
      };
      list_my_places: {
        Args: Record<PropertyKey, never>;
        Returns: {
          emoji: string;
          id: string;
          lat: number;
          lng: number;
          name: string;
          radius_m: number;
          recipient_ids: string[];
          recipient_names: string[];
        }[];
      };
      list_place_alerts_for_me: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          emoji: string;
          owner_id: string;
          owner_name: string;
          place_id: string;
          place_name: string;
        }[];
      };
      list_settlements: {
        Args: { p_book_id: string };
        Returns: {
          amount_cents: number;
          created_at: string;
          from_name: string;
          from_user: string;
          id: string;
          to_name: string;
          to_user: string;
        }[];
      };
      list_sos_alerts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          accuracy_m: number;
          avatar_path: string;
          created_at: string;
          display_name: string;
          id: string;
          is_mine: boolean;
          lat: number;
          lng: number;
          message: string;
          resolved_at: string;
          user_id: string;
        }[];
      };
      list_statuses: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          display_name: string;
          emoji: string;
          expires_at: string;
          text: string;
          updated_at: string;
          user_id: string;
          username: string;
        }[];
      };
      list_trips: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          dest_lat: number;
          dest_lng: number;
          destination_label: string;
          display_name: string;
          expected_arrival_at: string;
          id: string;
          is_mine: boolean;
          owner_id: string;
          position_at: string;
          remaining_m: number;
          started_at: string;
        }[];
      };
      location_access_level: { Args: { p_owner: string; p_viewer?: string }; Returns: string };
      mark_all_notifications_read: { Args: Record<PropertyKey, never>; Returns: undefined };
      mark_conversation_read: { Args: { p_conversation_id: string }; Returns: undefined };
      mute_place_alert: { Args: { p_place_id: string }; Returns: undefined };
      purge_expired_bubbles: { Args: Record<PropertyKey, never>; Returns: undefined };
      purge_expired_location_data: { Args: Record<PropertyKey, never>; Returns: undefined };
      purge_expired_statuses: { Args: Record<PropertyKey, never>; Returns: undefined };
      purge_location_history: { Args: Record<PropertyKey, never>; Returns: undefined };
      purge_old_check_ins: { Args: Record<PropertyKey, never>; Returns: undefined };
      purge_sos_alerts: { Args: Record<PropertyKey, never>; Returns: undefined };
      record_location_history: {
        Args: { p_accuracy_m?: number; p_lat: number; p_lng: number; p_recorded_at?: string };
        Returns: boolean;
      };
      register_device: {
        Args: { p_app_version?: string; p_platform: string; p_token: string };
        Returns: undefined;
      };
      remove_emergency_contact: { Args: { p_contact_id: string }; Returns: undefined };
      remove_friendship: { Args: { p_other: string }; Returns: undefined };
      remove_group_member: { Args: { p_group_id: string; p_user_id: string }; Returns: undefined };
      report_place_event: { Args: { p_event: string; p_place_id: string }; Returns: number };
      report_user: {
        Args: {
          p_details?: string;
          p_message_id?: string;
          p_reason: Database['public']['Enums']['report_reason'];
          p_user_id: string;
        };
        Returns: string;
      };
      request_check_in: { Args: { p_user_id: string }; Returns: undefined };
      resolve_sos: { Args: Record<PropertyKey, never>; Returns: undefined };
      respond_friend_request: {
        Args: { p_accept: boolean; p_requester: string };
        Returns: undefined;
      };
      respond_to_event: {
        Args: { p_event_id: string; p_status: Database['public']['Enums']['rsvp_status'] };
        Returns: undefined;
      };
      respond_to_group_invitation: {
        Args: { p_accept: boolean; p_invitation_id: string };
        Returns: undefined;
      };
      revoke_invite_link: { Args: { p_token: string }; Returns: undefined };
      save_place: {
        Args: {
          p_emoji?: string;
          p_lat: number;
          p_lng: number;
          p_name: string;
          p_place_id?: string;
          p_radius_m?: number;
          p_recipient_ids?: string[];
        };
        Returns: string;
      };
      send_check_in: {
        Args: {
          p_accuracy_m?: number;
          p_group_id?: string;
          p_kind: string;
          p_lat?: number;
          p_lng?: number;
          p_message?: string;
          p_place_label?: string;
          p_recipient_ids?: string[];
        };
        Returns: string;
      };
      send_friend_request: {
        Args: { p_target: string };
        Returns: Database['public']['Enums']['friendship_status'];
      };
      send_message: {
        Args: {
          p_body?: string;
          p_conversation_id: string;
          p_image_path?: string;
          p_reply_to?: string;
        };
        Returns: string;
      };
      set_event_item_done: { Args: { p_done: boolean; p_item_id: string }; Returns: undefined };
      set_group_member_role: {
        Args: {
          p_group_id: string;
          p_role: Database['public']['Enums']['group_role'];
          p_user_id: string;
        };
        Returns: undefined;
      };
      set_location_history: {
        Args: { p_enabled: boolean; p_retention_days?: number; p_share_trail?: boolean };
        Returns: undefined;
      };
      set_my_status: {
        Args: { p_emoji: string; p_expires_at: string; p_notify_friends?: boolean; p_text: string };
        Returns: number;
      };
      start_bubble: {
        Args: { p_hours: number; p_lat: number; p_lng: number; p_radius_m: number };
        Returns: string;
      };
      start_location_share: {
        Args: { p_duration_minutes?: number; p_group_id?: string; p_recipient_ids?: string[] };
        Returns: string;
      };
      start_trip: {
        Args: {
          p_dest_lat: number;
          p_dest_lng: number;
          p_destination_label: string;
          p_expected_minutes: number;
          p_group_id?: string;
          p_recipient_ids?: string[];
        };
        Returns: string;
      };
      stop_bubble: { Args: Record<PropertyKey, never>; Returns: undefined };
      stop_location_share: { Args: { p_share_id: string }; Returns: undefined };
      toggle_message_reaction: { Args: { p_emoji: string; p_message_id: string }; Returns: string };
      transfer_group_ownership: {
        Args: { p_group_id: string; p_new_owner: string };
        Returns: undefined;
      };
      trigger_sos: {
        Args: { p_accuracy_m?: number; p_lat?: number; p_lng?: number; p_message?: string };
        Returns: string;
      };
      unblock_user: { Args: { p_user_id: string }; Returns: undefined };
      unregister_device: { Args: { p_token: string }; Returns: undefined };
      update_event: {
        Args: {
          p_address?: string;
          p_description?: string;
          p_ends_at?: string;
          p_event_id: string;
          p_extra_info?: string;
          p_lat?: number;
          p_lng?: number;
          p_place_name?: string;
          p_starts_at: string;
          p_title: string;
        };
        Returns: undefined;
      };
      update_expense: {
        Args: {
          p_amount_cents: number;
          p_amounts?: number[];
          p_beneficiaries: string[];
          p_category?: Database['public']['Enums']['expense_category'];
          p_expense_id: string;
          p_paid_by: string;
          p_spent_on?: string;
          p_title: string;
        };
        Returns: undefined;
      };
      update_live_position: {
        Args: {
          p_accuracy_m?: number;
          p_battery_charging?: boolean;
          p_battery_level?: number;
          p_heading?: number;
          p_lat: number;
          p_lng: number;
          p_recorded_at?: string;
          p_speed?: number;
        };
        Returns: boolean;
      };
      validate_event_input: {
        Args: {
          p_ends_at: string;
          p_lat: number;
          p_lng: number;
          p_starts_at: string;
          p_title: string;
        };
        Returns: undefined;
      };
      vote_poll: { Args: { p_option_ids: string[]; p_poll_id: string }; Returns: undefined };
    };
    Enums: {
      conversation_type: 'event' | 'group' | 'direct';
      event_status: 'scheduled' | 'cancelled';
      expense_category:
        'food' | 'drinks' | 'transport' | 'lodging' | 'activity' | 'shopping' | 'other';
      friendship_status: 'pending' | 'accepted';
      group_role: 'owner' | 'admin' | 'member';
      invitation_status: 'pending' | 'accepted' | 'declined' | 'cancelled';
      invite_kind: 'friend' | 'group' | 'event';
      location_precision: 'city' | 'precise';
      message_kind: 'text' | 'image' | 'system' | 'poll';
      notification_type:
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
      profile_visibility: 'private' | 'public';
      report_reason: 'spam' | 'harassment' | 'inappropriate' | 'impersonation' | 'other';
      report_status: 'open' | 'resolved' | 'dismissed';
      rsvp_status: 'pending' | 'accepted' | 'declined' | 'maybe';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      conversation_type: ['event', 'group', 'direct'],
      event_status: ['scheduled', 'cancelled'],
      expense_category: ['food', 'drinks', 'transport', 'lodging', 'activity', 'shopping', 'other'],
      friendship_status: ['pending', 'accepted'],
      group_role: ['owner', 'admin', 'member'],
      invitation_status: ['pending', 'accepted', 'declined', 'cancelled'],
      invite_kind: ['friend', 'group', 'event'],
      location_precision: ['city', 'precise'],
      message_kind: ['text', 'image', 'system', 'poll'],
      notification_type: [
        'group_invitation',
        'group_invitation_accepted',
        'event_invitation',
        'event_response',
        'event_updated',
        'event_cancelled',
        'event_reminder',
        'chat_message',
        'location_share_started',
        'location_share_ended',
        'expense_added',
        'low_battery',
        'check_in',
        'check_in_request',
        'sos',
        'sos_resolved',
        'emergency_contact_added',
        'place_arrival',
        'place_departure',
        'friend_status',
        'location_lost',
        'trip',
        'friend_request',
        'friend_request_accepted',
      ],
      profile_visibility: ['private', 'public'],
      report_reason: ['spam', 'harassment', 'inappropriate', 'impersonation', 'other'],
      report_status: ['open', 'resolved', 'dismissed'],
      rsvp_status: ['pending', 'accepted', 'declined', 'maybe'],
    },
  },
} as const;
