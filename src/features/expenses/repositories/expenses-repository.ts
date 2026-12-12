import { AppError } from '@/errors';
import { getSupabase, type AppSupabaseClient } from '@/lib/supabase/client';
import { publicStorageUrl } from '@/lib/supabase/storage';
import { unwrap } from '@/lib/supabase/unwrap';

import type {
  Balance,
  Expense,
  ExpenseBook,
  ExpenseInput,
  ExpenseShare,
  Settlement,
} from '../types';

export interface ExpensesRepository {
  getBook(eventId: string): Promise<ExpenseBook | null>;
  createBook(eventId: string, currency: string): Promise<string>;
  listExpenses(bookId: string): Promise<Expense[]>;
  getBalances(bookId: string): Promise<Balance[]>;
  listSettlements(bookId: string): Promise<Settlement[]>;
  addExpense(bookId: string, input: ExpenseInput): Promise<string>;
  updateExpense(expenseId: string, input: ExpenseInput): Promise<void>;
  deleteExpense(expenseId: string): Promise<void>;
  addSettlement(
    bookId: string,
    fromUserId: string,
    toUserId: string,
    amountCents: number,
  ): Promise<void>;
  deleteSettlement(settlementId: string): Promise<void>;
}

const expenseArgs = (input: ExpenseInput) => ({
  p_title: input.title,
  p_amount_cents: input.amountCents,
  p_paid_by: input.paidBy,
  p_beneficiaries: input.beneficiaries,
  p_amounts: input.amounts ?? undefined,
  p_category: input.category,
});

export function createExpensesRepository(getClient: () => AppSupabaseClient): ExpensesRepository {
  return {
    async getBook(eventId) {
      const rows = await unwrap(() => getClient().rpc('get_expense_book', { p_event_id: eventId }));
      const r = rows?.[0];
      return r
        ? {
            id: r.id,
            currency: r.currency,
            totalCents: Number(r.total_cents),
            expenseCount: r.expense_count,
          }
        : null;
    },

    async createBook(eventId, currency) {
      const id = await unwrap(() =>
        getClient().rpc('create_expense_book', { p_event_id: eventId, p_currency: currency }),
      );
      if (typeof id !== 'string') throw new AppError('unknown');
      return id;
    },

    async listExpenses(bookId) {
      const rows = await unwrap(() => getClient().rpc('list_expenses', { p_book_id: bookId }));
      return (rows ?? []).map((r) => ({
        id: r.id,
        title: r.title,
        amountCents: Number(r.amount_cents),
        category: r.category,
        spentOn: r.spent_on,
        splitMode: r.split_mode as Expense['splitMode'],
        paidBy: r.paid_by,
        payerName: r.payer_name,
        shares: ((r.shares ?? []) as unknown as ExpenseShare[]).map((s) => ({
          userId: s.userId,
          amountCents: Number(s.amountCents),
        })),
      }));
    },

    async getBalances(bookId) {
      const rows = await unwrap(() =>
        getClient().rpc('get_expense_balances', { p_book_id: bookId }),
      );
      return (rows ?? []).map((r) => ({
        userId: r.user_id,
        displayName: r.display_name,
        avatarUrl: publicStorageUrl('avatars', r.avatar_path),
        paidCents: Number(r.paid_cents),
        owedCents: Number(r.owed_cents),
        balanceCents: Number(r.balance_cents),
      }));
    },

    async listSettlements(bookId) {
      const rows = await unwrap(() => getClient().rpc('list_settlements', { p_book_id: bookId }));
      return (rows ?? []).map((r) => ({
        id: r.id,
        fromUserId: r.from_user,
        fromName: r.from_name,
        toUserId: r.to_user,
        toName: r.to_name,
        amountCents: Number(r.amount_cents),
        createdAt: r.created_at,
      }));
    },

    async addExpense(bookId, input) {
      const id = await unwrap(() =>
        getClient().rpc('add_expense', { p_book_id: bookId, ...expenseArgs(input) }),
      );
      if (typeof id !== 'string') throw new AppError('unknown');
      return id;
    },

    async updateExpense(expenseId, input) {
      await unwrap(() =>
        getClient().rpc('update_expense', { p_expense_id: expenseId, ...expenseArgs(input) }),
      );
    },

    async deleteExpense(expenseId) {
      await unwrap(() => getClient().rpc('delete_expense', { p_expense_id: expenseId }));
    },

    async addSettlement(bookId, fromUserId, toUserId, amountCents) {
      await unwrap(() =>
        getClient().rpc('add_settlement', {
          p_book_id: bookId,
          p_from: fromUserId,
          p_to: toUserId,
          p_amount_cents: amountCents,
        }),
      );
    },

    async deleteSettlement(settlementId) {
      await unwrap(() => getClient().rpc('delete_settlement', { p_settlement_id: settlementId }));
    },
  };
}

export const expensesRepository: ExpensesRepository = createExpensesRepository(getSupabase);
