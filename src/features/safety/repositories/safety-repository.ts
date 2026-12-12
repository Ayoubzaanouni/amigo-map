import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import type { EmergencyContact, SosAlert } from '../types';

export interface SafetyRepository {
  listContacts(): Promise<EmergencyContact[]>;
  addContact(userId: string): Promise<void>;
  removeContact(userId: string): Promise<void>;
  leaveContacts(ownerId: string): Promise<void>;
  listAlerts(): Promise<SosAlert[]>;
  triggerSos(
    position: { lat: number; lng: number; accuracyM: number | null } | null,
  ): Promise<string>;
  resolveSos(): Promise<void>;
}

export function createSafetyRepository(getClient: () => AppSupabaseClient): SafetyRepository {
  return {
    async listContacts() {
      const rows = await unwrap(() => getClient().rpc('list_emergency_contacts'));
      return (rows ?? []).map((r) => ({
        direction: r.direction as EmergencyContact['direction'],
        userId: r.user_id,
        displayName: r.display_name,
        username: r.username,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
      }));
    },
    async addContact(userId) {
      await unwrap(() => getClient().rpc('add_emergency_contact', { p_contact_id: userId }));
    },
    async removeContact(userId) {
      await unwrap(() => getClient().rpc('remove_emergency_contact', { p_contact_id: userId }));
    },
    async leaveContacts(ownerId) {
      await unwrap(() => getClient().rpc('leave_emergency_contacts', { p_owner_id: ownerId }));
    },
    async listAlerts() {
      const rows = await unwrap(() => getClient().rpc('list_sos_alerts'));
      return (rows ?? []).map((r) => ({
        id: r.id,
        userId: r.user_id,
        displayName: r.display_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
        lat: r.lat,
        lng: r.lng,
        accuracyM: r.accuracy_m,
        message: r.message,
        createdAt: r.created_at,
        resolvedAt: r.resolved_at,
        isMine: r.is_mine,
      }));
    },
    async triggerSos(position) {
      const id = await unwrap(() =>
        getClient().rpc('trigger_sos', {
          p_lat: position?.lat,
          p_lng: position?.lng,
          p_accuracy_m: position?.accuracyM ?? undefined,
        }),
      );
      return id as string;
    },
    async resolveSos() {
      await unwrap(() => getClient().rpc('resolve_sos'));
    },
  };
}

export const safetyRepository: SafetyRepository = createSafetyRepository(getSupabase);
