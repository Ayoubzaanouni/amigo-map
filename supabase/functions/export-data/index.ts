import '@supabase/functions-js/edge-runtime.d.ts';

import { createUserClient, getUserIdFromToken, USER_FILE_BUCKETS } from '../_shared/supabase.ts';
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

      const files: Record<string, string[]> = {};
      for (const bucket of USER_FILE_BUCKETS) {
        const { data, error } = await client.storage.from(bucket).list(userId);
        if (error) throw error;
        files[bucket] = (data ?? []).map((f) => `${userId}/${f.name}`);
      }

      return {
        account: {
          email: auth.user.email,
          created_at: auth.user.created_at,
          last_sign_in_at: auth.user.last_sign_in_at,
          providers: auth.user.app_metadata?.providers ?? [],
        },
        profile,
        files,
      };
    },
  }),
);
