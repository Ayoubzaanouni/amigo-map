export type ExpenseCategory =
  'food' | 'drinks' | 'transport' | 'lodging' | 'activity' | 'shopping' | 'other';

export interface ExpenseBook {
  id: string;
  currency: string;
  totalCents: number;
  expenseCount: number;
}

export interface ExpenseShare {
  userId: string;
  amountCents: number;
}

export interface Expense {
  id: string;
  title: string;
  amountCents: number;
  category: ExpenseCategory;
  spentOn: string;
  splitMode: 'equal' | 'amounts';
  paidBy: string;
  payerName: string;
  shares: ExpenseShare[];
}

export interface Balance {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  paidCents: number;
  owedCents: number;
  balanceCents: number;
}

export interface Settlement {
  id: string;
  fromUserId: string;
  fromName: string;
  toUserId: string;
  toName: string;
  amountCents: number;
  createdAt: string;
}

/** Remboursement suggéré pour solder les comptes. */
export interface SuggestedTransfer {
  fromUserId: string;
  fromName: string;
  toUserId: string;
  toName: string;
  amountCents: number;
}

export interface ExpenseInput {
  title: string;
  amountCents: number;
  paidBy: string;
  category: ExpenseCategory;
  /** Partage égal entre ces personnes… */
  beneficiaries: string[];
  /** …ou montants personnalisés (même ordre que `beneficiaries`). */
  amounts: number[] | null;
}
