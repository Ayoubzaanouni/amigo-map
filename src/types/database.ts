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
      transfer_group_ownership: {
        Args: { p_group_id: string; p_new_owner: string };
        Returns: undefined;
      };
    };
    Enums: {
      friendship_status: 'pending' | 'accepted';
      group_role: 'owner' | 'admin' | 'member';
      invitation_status: 'pending' | 'accepted' | 'declined' | 'cancelled';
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
      profile_visibility: ['private', 'public'],
    },
  },
} as const;
