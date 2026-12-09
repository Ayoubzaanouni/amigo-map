import '@supabase/functions-js/edge-runtime.d.ts';

import { createAdminClient, getUserIdFromToken, USER_FILE_BUCKETS } from '../_shared/supabase.ts';
import { createDeleteAccountHandler } from './handler.ts';

const admin = createAdminClient();

Deno.serve(
  createDeleteAccountHandler({
    getUserId: getUserIdFromToken,
    buckets: USER_FILE_BUCKETS,
    async listUserFiles(bucket, userId) {
      const { data, error } = await admin.storage.from(bucket).list(userId, { limit: 1000 });
      if (error) throw error;
      return (data ?? []).map((file) => `${userId}/${file.name}`);
    },
    async removeFiles(bucket, paths) {
      const { error } = await admin.storage.from(bucket).remove(paths);
      if (error) throw error;
    },
    async deleteUser(userId) {
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw error;
    },
  }),
);
