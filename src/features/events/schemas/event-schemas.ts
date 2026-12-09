import { z } from 'zod';

const place = z
  .object({
    name: z.string().nullable(),
    address: z.string().nullable(),
    lat: z.number().nullable(),
    lng: z.number().nullable(),
  })
  .nullable();

export const eventFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Donnez un nom à la sortie.')
      .max(100, '100 caractères maximum.'),
    description: z.string().trim().max(2000, '2000 caractères maximum.'),
    placeName: z.string().trim().max(120, '120 caractères maximum.'),
    place,
    startsAt: z.date({ message: 'Choisissez la date et l’heure.' }).nullable(),
    endsAt: z.date().nullable(),
    extraInfo: z.string().trim().max(1000, '1000 caractères maximum.'),
  })
  .refine((v) => v.startsAt !== null, {
    path: ['startsAt'],
    message: 'Choisissez la date et l’heure.',
  })
  .refine((v) => !v.startsAt || v.startsAt.getTime() > Date.now() - 5 * 60_000, {
    path: ['startsAt'],
    message: 'La sortie doit être dans le futur.',
  })
  .refine((v) => !v.endsAt || !v.startsAt || v.endsAt > v.startsAt, {
    path: ['endsAt'],
    message: 'La fin doit être après le début.',
  });

export type EventFormValues = z.infer<typeof eventFormSchema>;
