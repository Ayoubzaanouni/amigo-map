import { passwordSchema, signInSchema, signUpSchema, usernameSchema } from './auth-schemas';

const validSignUp = {
  displayName: 'Léa',
  username: 'lea.martin',
  email: '  Lea@Example.com ',
  password: 'motdepasse1',
  passwordConfirmation: 'motdepasse1',
};

describe('schémas d’authentification', () => {
  it('nettoie l’e-mail saisi', () => {
    const result = signInSchema.parse({ email: ' lea@example.com ', password: 'x' });
    expect(result.email).toBe('lea@example.com');
  });

  it('refuse un e-mail invalide', () => {
    expect(signInSchema.safeParse({ email: 'lea@', password: 'x' }).success).toBe(false);
  });

  it.each(['court1', 'sanschiffre', '12345678'])('refuse le mot de passe faible %p', (pwd) => {
    expect(passwordSchema.safeParse(pwd).success).toBe(false);
  });

  it('accepte un mot de passe conforme à la politique serveur', () => {
    expect(passwordSchema.safeParse('motdepasse1').success).toBe(true);
  });

  it.each(['ab', 'avec espace', 'émoji', 'a'.repeat(31)])('refuse le pseudo %p', (u) => {
    expect(usernameSchema.safeParse(u).success).toBe(false);
  });

  it('valide une inscription complète', () => {
    expect(signUpSchema.safeParse(validSignUp).success).toBe(true);
  });

  it('exige des mots de passe identiques', () => {
    const result = signUpSchema.safeParse({ ...validSignUp, passwordConfirmation: 'autre1234' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['passwordConfirmation']);
  });
});
