import { AppError } from './app-error';
import { toAppError } from './to-app-error';

describe('toAppError', () => {
  it('conserve une AppError existante', () => {
    const error = new AppError('cancelled');
    expect(toAppError(error)).toBe(error);
  });

  it.each([
    [{ code: 'invalid_credentials', status: 400 }, 'invalid_credentials'],
    [{ code: 'email_not_confirmed' }, 'email_not_confirmed'],
    [{ code: 'weak_password' }, 'weak_password'],
    [{ code: 'over_email_send_rate_limit' }, 'rate_limited'],
    [{ code: 'flow_state_expired' }, 'invalid_link'],
    [{ code: '42501', message: 'permission denied for table profiles' }, 'permission_denied'],
    [
      {
        code: '23505',
        message: 'duplicate key value violates unique constraint "profiles_username_key"',
      },
      'username_taken',
    ],
    [{ status: 429 }, 'rate_limited'],
    [{ code: 'P0429' }, 'rate_limited'],
    [{ name: 'AuthRetryableFetchError', message: 'Network request failed' }, 'network'],
    [new TypeError('Network request failed'), 'network'],
    [{ code: 'something_new' }, 'unknown'],
    ['texte brut', 'unknown'],
  ])('%p → %s', (input, expected) => {
    expect(toAppError(input).code).toBe(expected);
  });

  it('fournit un message utilisateur en français', () => {
    expect(toAppError({ code: 'invalid_credentials' }).userMessage).toBe(
      'E-mail ou mot de passe incorrect.',
    );
  });
});
