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
      live_positions: {
        Row: {
          accuracy_m: number | null;
          heading: number | null;
          lat: number;
          lng: number;
          recorded_at: string;
          speed: number | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accuracy_m?: number | null;
          heading?: number | null;
          lat: number;
          lng: number;
          recorded_at: string;
          speed?: number | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          accuracy_m?: number | null;
          heading?: number | null;
          lat?: number;
          lng?: number;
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
          expires_at: string | null;
          id: string;
          owner_id: string;
          source_group_id: string | null;
          started_at: string;
          stopped_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          expires_at?: string | null;
          id?: string;
          owner_id: string;
          source_group_id?: string | null;
          started_at?: string;
          stopped_at?: string | null;
        };
        Update: {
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
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      are_connected: { Args: { user_a: string; user_b: string }; Returns: boolean };
      are_friends: { Args: { user_a: string; user_b: string }; Returns: boolean };
      can_manage_group_folder: { Args: { p_folder: string }; Returns: boolean };
      can_see_live_position: { Args: { p_owner: string; p_viewer?: string }; Returns: boolean };
      cancel_group_invitation: { Args: { p_invitation_id: string }; Returns: undefined };
      create_group: {
        Args: { p_color?: string; p_description?: string; p_name: string };
        Returns: string;
      };
      delete_group: { Args: { p_group_id: string }; Returns: undefined };
      find_profile_by_username: {
        Args: { search_username: string };
        Returns: {
          avatar_path: string;
          display_name: string;
          id: string;
          username: string;
        }[];
      };
      geocode_rate_hit: { Args: { p_limit?: number; p_user_id: string }; Returns: boolean };
      get_visible_live_positions: {
        Args: Record<PropertyKey, never>;
        Returns: {
          accuracy_m: number;
          avatar_path: string;
          display_name: string;
          expires_at: string;
          lat: number;
          lng: number;
          recorded_at: string;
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
      invite_to_group: { Args: { p_group_id: string; p_invitee: string }; Returns: string };
      is_group_admin: { Args: { p_group_id: string }; Returns: boolean };
      is_group_member: { Args: { p_group_id: string }; Returns: boolean };
      is_username_available: { Args: { candidate: string }; Returns: boolean };
      leave_group: { Args: { p_group_id: string }; Returns: undefined };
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
      location_access_level: { Args: { p_owner: string; p_viewer?: string }; Returns: string };
      purge_expired_location_data: { Args: Record<PropertyKey, never>; Returns: undefined };
      remove_friendship: { Args: { p_other: string }; Returns: undefined };
      remove_group_member: { Args: { p_group_id: string; p_user_id: string }; Returns: undefined };
      respond_friend_request: {
        Args: { p_accept: boolean; p_requester: string };
        Returns: undefined;
      };
      respond_to_group_invitation: {
        Args: { p_accept: boolean; p_invitation_id: string };
        Returns: undefined;
      };
      send_friend_request: {
        Args: { p_target: string };
        Returns: Database['public']['Enums']['friendship_status'];
      };
      set_group_member_role: {
        Args: {
          p_group_id: string;
          p_role: Database['public']['Enums']['group_role'];
          p_user_id: string;
        };
        Returns: undefined;
      };
      start_location_share: {
        Args: { p_duration_minutes?: number; p_group_id?: string; p_recipient_ids?: string[] };
        Returns: string;
      };
      stop_location_share: { Args: { p_share_id: string }; Returns: undefined };
      transfer_group_ownership: {
        Args: { p_group_id: string; p_new_owner: string };
        Returns: undefined;
      };
      update_live_position: {
        Args: {
          p_accuracy_m?: number;
          p_heading?: number;
          p_lat: number;
          p_lng: number;
          p_recorded_at?: string;
          p_speed?: number;
        };
        Returns: boolean;
      };
    };
    Enums: {
      friendship_status: 'pending' | 'accepted';
      group_role: 'owner' | 'admin' | 'member';
      invitation_status: 'pending' | 'accepted' | 'declined' | 'cancelled';
      location_precision: 'city' | 'precise';
      profile_visibility: 'private' | 'public';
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
      friendship_status: ['pending', 'accepted'],
      group_role: ['owner', 'admin', 'member'],
      invitation_status: ['pending', 'accepted', 'declined', 'cancelled'],
      location_precision: ['city', 'precise'],
      profile_visibility: ['private', 'public'],
    },
  },
} as const;
