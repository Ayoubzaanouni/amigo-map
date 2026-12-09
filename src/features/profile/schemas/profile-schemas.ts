import { z } from 'zod';

const USERNAME_PATTERN = /^[A-Za-z0-9_.]{3,30}$/;

/** Formulaire d'édition du profil (valeurs brutes des champs texte). */
export const profileFormSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Saisissez un nom d’affichage.')
    .max(60, '60 caractères maximum.'),
  username: z
    .string()
    .trim()
    .regex(USERNAME_PATTERN, '3 à 30 caractères : lettres, chiffres, « _ » ou « . ».'),
  firstName: z.string().trim().max(60, '60 caractères maximum.'),
  lastName: z.string().trim().max(60, '60 caractères maximum.'),
  bio: z.string().trim().max(160, '160 caractères maximum.'),
  visibility: z.enum(['private', 'public']),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;
