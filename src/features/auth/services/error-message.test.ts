import { AppError } from '@/errors';

import { getActionErrorMessage } from './error-message';

describe('getActionErrorMessage', () => {
  it('ne montre rien sans erreur ou si l’utilisateur a annulé', () => {
    expect(getActionErrorMessage(null)).toBeNull();
    expect(getActionErrorMessage(new AppError('cancelled'))).toBeNull();
  });

  it('renvoie le message utilisateur', () => {
    expect(getActionErrorMessage({ code: 'invalid_credentials' })).toBe(
      'E-mail ou mot de passe incorrect.',
    );
  });
});
