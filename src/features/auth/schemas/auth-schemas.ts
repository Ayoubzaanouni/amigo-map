import { z } from 'zod';

/**
 * Règles de validation des formulaires d'authentification.
 * Elles reprennent celles du serveur (supabase/config.jsonc et contraintes SQL) :
 * le serveur reste l'autorité, ces règles servent à guider l'utilisateur.
 */
export const USERNAME_PATTERN = /^[A-Za-z0-9_.]{3,30}$/;

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Saisissez votre adresse e-mail.')
  .pipe(z.email('Adresse e-mail invalide.'));

export const passwordSchema = z
  .string()
  .min(8, 'Au moins 8 caractères.')
  .max(72, '72 caractères maximum.')
  .regex(/[A-Za-z]/, 'Au moins une lettre.')
  .regex(/\d/, 'Au moins un chiffre.');

export const usernameSchema = z
  .string()
  .trim()
  .regex(USERNAME_PATTERN, '3 à 30 caractères : lettres, chiffres, « _ » ou « . ».');

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Saisissez votre prénom ou un nom d’affichage.')
  .max(60, '60 caractères maximum.');

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Saisissez votre mot de passe.'),
});

export const signUpSchema = z
  .object({
    displayName: displayNameSchema,
    username: usernameSchema,
    email: emailSchema,
    password: passwordSchema,
    passwordConfirmation: z.string(),
  })
  .refine((v) => v.password === v.passwordConfirmation, {
    path: ['passwordConfirmation'],
    message: 'Les mots de passe ne correspondent pas.',
  });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    passwordConfirmation: z.string(),
  })
  .refine((v) => v.password === v.passwordConfirmation, {
    path: ['passwordConfirmation'],
    message: 'Les mots de passe ne correspondent pas.',
  });

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
