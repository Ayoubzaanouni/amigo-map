import '@supabase/functions-js/edge-runtime.d.ts';

import {
  createAdminClient,
  getUserIdFromToken,
  listUserStoragePaths,
  USER_FILE_BUCKETS,
} from '../_shared/supabase.ts';
import { createDeleteAccountHandler } from './handler.ts';

const admin = createAdminClient();

Deno.serve(
  createDeleteAccountHandler({
    getUserId: getUserIdFromToken,
    async isLocked(userId) {
      const { data, error } = await admin
        .from('locked_accounts')
        .select('user_id')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      return data !== null;
    },
    buckets: USER_FILE_BUCKETS,
    listUserFiles: (bucket, userId) => listUserStoragePaths(admin, bucket, userId),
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
