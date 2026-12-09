import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, type AppStateStatus } from 'react-native';

import { getEnv } from '@/lib/env';
import type { Database } from '@/types/database';

import { encryptedStorage } from './encrypted-storage';

export type AppSupabaseClient = SupabaseClient<Database>;

let client: AppSupabaseClient | null = null;

/**
 * Client Supabase unique de l'application (créé à la première utilisation).
 * À n'utiliser QUE dans les repositories (règle ESLint).
 */
export function getSupabase(): AppSupabaseClient {
  if (client) {
    return client;
  }
  const env = getEnv();
  client = createClient<Database>(env.supabaseUrl, env.supabaseKey, {
    auth: {
      storage: encryptedStorage,
      autoRefreshToken: true,
      persistSession: true,
      // Application mobile : les liens (confirmation, mot de passe) arrivent par
      // deep link et sont traités explicitement (PKCE : ?code=…).
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  });

  // Le rafraîchissement automatique du jeton n'a lieu que lorsque l'app est au
  // premier plan (économie de batterie, pas de timers en arrière-plan).
  const onAppStateChange = (state: AppStateStatus) => {
    if (state === 'active') {
      client?.auth.startAutoRefresh();
    } else {
      client?.auth.stopAutoRefresh();
    }
  };
  AppState.addEventListener('change', onAppStateChange);

  return client;
}
