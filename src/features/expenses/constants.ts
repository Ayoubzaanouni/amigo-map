import type { ExpenseCategory } from './types';

export const EXPENSE_CATEGORIES: readonly {
  value: ExpenseCategory;
  label: string;
  emoji: string;
}[] = [
  { value: 'food', label: 'Repas', emoji: '🍽️' },
  { value: 'drinks', label: 'Boissons', emoji: '🍹' },
  { value: 'transport', label: 'Transport', emoji: '🚗' },
  { value: 'lodging', label: 'Logement', emoji: '🏠' },
  { value: 'activity', label: 'Activité', emoji: '🎟️' },
  { value: 'shopping', label: 'Courses', emoji: '🛒' },
  { value: 'other', label: 'Autre', emoji: '💳' },
];

export const CATEGORY_BY_VALUE = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.value, c]),
) as Record<ExpenseCategory, (typeof EXPENSE_CATEGORIES)[number]>;

/** Devises proposées à la création du carnet (une devise par sortie). */
export const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'MAD', 'TND', 'DZD'] as const;
