import { z } from 'zod';

export const groupFormSchema = z.object({
  name: z.string().trim().min(1, 'Donnez un nom au groupe.').max(60, '60 caractères maximum.'),
  description: z.string().trim().max(280, '280 caractères maximum.'),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export type GroupFormValues = z.infer<typeof groupFormSchema>;
