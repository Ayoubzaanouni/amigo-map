import { getSupabase } from './client';

export type PublicBucket = 'avatars' | 'group-images';

/** URL publique d'un fichier d'un bucket public, ou null sans chemin. */
export function publicStorageUrl(
  bucket: PublicBucket,
  path: string | null | undefined,
): string | null {
  return path ? getSupabase().storage.from(bucket).getPublicUrl(path).data.publicUrl : null;
}
