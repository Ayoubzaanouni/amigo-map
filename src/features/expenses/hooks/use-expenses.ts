import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { expensesRepository } from '../repositories/expenses-repository';
import type { ExpenseInput } from '../types';

export const expenseKeys = {
  all: ['expenses'] as const,
  book: (eventId: string) => ['expenses', 'book', eventId] as const,
  list: (bookId: string) => ['expenses', bookId, 'list'] as const,
  balances: (bookId: string) => ['expenses', bookId, 'balances'] as const,
  settlements: (bookId: string) => ['expenses', bookId, 'settlements'] as const,
};

export const useExpenseBook = (eventId: string) =>
  useQuery({
    queryKey: expenseKeys.book(eventId),
    queryFn: () => expensesRepository.getBook(eventId),
  });

export const useExpenses = (bookId: string | undefined) =>
  useQuery({
    queryKey: expenseKeys.list(bookId ?? ''),
    queryFn: () => expensesRepository.listExpenses(bookId!),
    enabled: Boolean(bookId),
  });

export const useBalances = (bookId: string | undefined) =>
  useQuery({
    queryKey: expenseKeys.balances(bookId ?? ''),
    queryFn: () => expensesRepository.getBalances(bookId!),
    enabled: Boolean(bookId),
  });

export const useSettlements = (bookId: string | undefined) =>
  useQuery({
    queryKey: expenseKeys.settlements(bookId ?? ''),
    queryFn: () => expensesRepository.listSettlements(bookId!),
    enabled: Boolean(bookId),
  });

/** Toute écriture rafraîchit carnet, dépenses, soldes et remboursements. */
function useExpensesMutation<TVariables, TResult>(fn: (v: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: expenseKeys.all }),
  });
}

export const useCreateExpenseBook = (eventId: string) =>
  useExpensesMutation((currency: string) => expensesRepository.createBook(eventId, currency));

export const useAddExpense = (bookId: string) =>
  useExpensesMutation((input: ExpenseInput) => expensesRepository.addExpense(bookId, input));

export const useUpdateExpense = () =>
  useExpensesMutation(({ expenseId, input }: { expenseId: string; input: ExpenseInput }) =>
    expensesRepository.updateExpense(expenseId, input),
  );

export const useDeleteExpense = () =>
  useExpensesMutation((expenseId: string) => expensesRepository.deleteExpense(expenseId));

export const useAddSettlement = (bookId: string) =>
  useExpensesMutation(
    ({ from, to, amountCents }: { from: string; to: string; amountCents: number }) =>
      expensesRepository.addSettlement(bookId, from, to, amountCents),
  );

export const useDeleteSettlement = () =>
  useExpensesMutation((settlementId: string) => expensesRepository.deleteSettlement(settlementId));
