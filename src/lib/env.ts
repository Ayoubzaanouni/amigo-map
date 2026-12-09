import { z } from 'zod';

/**
 * Configuration publique de l'application, lue depuis les variables EXPO_PUBLIC_*
 * (injectées au moment du build). Chaque variable doit être référencée
 * explicitement (`process.env.EXPO_PUBLIC_X`) pour être remplacée par Metro.
 *
 * AUCUNE valeur secrète ici : tout ce qui est embarqué dans l'app est lisible.
 */
const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

const envSchema = z.object({
  supabaseUrl: z.url({ message: 'EXPO_PUBLIC_SUPABASE_URL doit être une URL valide' }),
  supabaseKey: z.string().min(20, {
    message:
      'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY (ou EXPO_PUBLIC_SUPABASE_ANON_KEY) est manquante',
  }),
  googleWebClientId: optionalString,
  googleIosClientId: optionalString,
  // Styles de carte (MapLibre) : remplaçables sans toucher au code.
  // Par défaut : OpenFreeMap (gratuit, sans clé, sans quota). Jamais tile.openstreetmap.org.
  mapStyleUrl: z.url().default('https://tiles.openfreemap.org/styles/liberty'),
  mapStyleUrlDark: z.url().default('https://tiles.openfreemap.org/styles/dark'),
});

export type AppEnv = z.infer<typeof envSchema>;

export type EnvResult = { ok: true; env: AppEnv } | { ok: false; error: string };

export function parseEnv(raw: Record<string, string | undefined>): EnvResult {
  const result = envSchema.safeParse({
    supabaseUrl: raw.EXPO_PUBLIC_SUPABASE_URL,
    supabaseKey: raw.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? raw.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    googleWebClientId: raw.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    googleIosClientId: raw.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    mapStyleUrl: raw.EXPO_PUBLIC_MAP_STYLE_URL || undefined,
    mapStyleUrlDark: raw.EXPO_PUBLIC_MAP_STYLE_URL_DARK || undefined,
  });
  if (!result.success) {
    return { ok: false, error: result.error.issues.map((i) => i.message).join('\n') };
  }
  return { ok: true, env: result.data };
}

export const envResult = parseEnv({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  EXPO_PUBLIC_MAP_STYLE_URL: process.env.EXPO_PUBLIC_MAP_STYLE_URL,
  EXPO_PUBLIC_MAP_STYLE_URL_DARK: process.env.EXPO_PUBLIC_MAP_STYLE_URL_DARK,
});

/** Configuration validée. Lève une erreur explicite si elle est invalide. */
export function getEnv(): AppEnv {
  if (!envResult.ok) {
    throw new Error(`Configuration invalide :\n${envResult.error}`);
  }
  return envResult.env;
}
