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

/** Buckets Storage contenant des fichiers appartenant à l'utilisateur. */
export const USER_FILE_BUCKETS = ['avatars', 'chat-images'] as const;

/**
 * Chemins des fichiers d'un utilisateur dans un bucket :
 *  - avatars : « <user_id>/… »
 *  - chat-images : « <conversation_id>/<user_id>/… » pour chacune de ses conversations
 */
export async function listUserStoragePaths(
  client: SupabaseClient,
  bucket: string,
  userId: string,
): Promise<string[]> {
  const folders: string[] = [];
  if (bucket === 'chat-images') {
    const { data, error } = await client
      .from('conversation_members')
      .select('conversation_id')
      .eq('user_id', userId);
    if (error) throw error;
    folders.push(...(data ?? []).map((row) => `${row.conversation_id}/${userId}`));
  } else {
    folders.push(userId);
  }
  const paths: string[] = [];
  for (const folder of folders) {
    const { data, error } = await client.storage.from(bucket).list(folder, { limit: 1000 });
    if (error) throw error;
    paths.push(...(data ?? []).map((file) => `${folder}/${file.name}`));
  }
  return paths;
}
