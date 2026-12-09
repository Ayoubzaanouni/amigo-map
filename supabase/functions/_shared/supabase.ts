import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Clients Supabase côté serveur. Les variables SUPABASE_* sont fournies
 * automatiquement par l'Edge Runtime (local et cloud) : rien n'est versionné.
 */
function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) {
    throw new Error(`Variable d'environnement manquante : ${name}`);
  }
  return value;
}

/** Client administrateur (service_role) : contourne la RLS, usage strictement limité. */
export function createAdminClient(): SupabaseClient {
  return createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Client agissant au nom de l'utilisateur (RLS appliquée). */
export function createUserClient(accessToken: string): SupabaseClient {
  return createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Identifiant de l'utilisateur authentifié par le jeton, ou null si invalide. */
export async function getUserIdFromToken(accessToken: string): Promise<string | null> {
  const { data, error } = await createAdminClient().auth.getUser(accessToken);
  return error || !data.user ? null : data.user.id;
}

/** Buckets Storage contenant des fichiers rangés par dossier utilisateur (`<user_id>/…`). */
export const USER_FILE_BUCKETS = ['avatars'] as const;
