import { parseAuthCallback } from './auth-callback';

describe('parseAuthCallback', () => {
  it('extrait le code PKCE', () => {
    expect(parseAuthCallback({ code: 'abc' })).toEqual({ kind: 'code', code: 'abc' });
  });

  it('gère un paramètre répété', () => {
    expect(parseAuthCallback({ code: ['abc', 'def'] })).toEqual({ kind: 'code', code: 'abc' });
  });

  it('signale un lien expiré', () => {
    const result = parseAuthCallback({ error: 'access_denied', error_code: 'otp_expired' });
    expect(result.kind === 'error' && result.error.code).toBe('invalid_link');
  });

  it('signale un lien sans code', () => {
    const result = parseAuthCallback({});
    expect(result.kind === 'error' && result.error.code).toBe('invalid_link');
  });
});
