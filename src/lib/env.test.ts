import { parseEnv } from './env';

const KEY = 'sb_publishable_ABCDEFGHIJKLMNOPQRSTUVWXYZ';

describe('parseEnv', () => {
  it('accepte une configuration complète', () => {
    const result = parseEnv({
      EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: KEY,
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'web-id',
    });
    expect(result).toEqual({
      ok: true,
      env: {
        supabaseUrl: 'http://127.0.0.1:54321',
        supabaseKey: KEY,
        googleWebClientId: 'web-id',
        googleIosClientId: undefined,
        mapStyleUrl: 'https://tiles.openfreemap.org/styles/liberty',
        mapStyleUrlDark: 'https://tiles.openfreemap.org/styles/dark',
      },
    });
  });

  it('accepte l’ancienne clé anon à défaut de clé publishable', () => {
    const result = parseEnv({
      EXPO_PUBLIC_SUPABASE_URL: 'https://xyz.supabase.co',
      EXPO_PUBLIC_SUPABASE_ANON_KEY: KEY,
    });
    expect(result.ok && result.env.supabaseKey).toBe(KEY);
  });

  it('considère une variable vide comme absente', () => {
    const result = parseEnv({
      EXPO_PUBLIC_SUPABASE_URL: 'https://xyz.supabase.co',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: KEY,
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '  ',
    });
    expect(result.ok && result.env.googleWebClientId).toBeUndefined();
  });

  it('signale une configuration manquante', () => {
    const result = parseEnv({});
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toContain('EXPO_PUBLIC_SUPABASE_URL');
  });
});
