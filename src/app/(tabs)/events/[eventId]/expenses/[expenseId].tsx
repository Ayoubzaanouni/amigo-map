import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Button, EmptyState, LoadingState, Screen } from '@/components/ui';
import { getActionErrorMessage, useCurrentUserId } from '@/features/auth';
import { useEventParticipants } from '@/features/events';
import {
  ExpenseForm,
  useDeleteExpense,
  useExpenseBook,
  useExpenses,
  useUpdateExpense,
} from '@/features/expenses';
import { useTheme } from '@/theme';
import { confirm } from '@/utils/confirm';

export default function EditExpenseScreen() {
  const theme = useTheme();
  const { eventId, expenseId } = useLocalSearchParams<{ eventId: string; expenseId: string }>();
  const me = useCurrentUserId();
  const book = useExpenseBook(eventId);
  const expenses = useExpenses(book.data?.id);
  const participants = useEventParticipants(eventId);
  const update = useUpdateExpense();
  const remove = useDeleteExpense();

  if (book.isPending || expenses.isPending || participants.isPending) return <LoadingState />;
  const expense = expenses.data?.find((x) => x.id === expenseId);
  if (!book.data || !expense) {
    return (
      <Screen scroll={false} edges={['bottom']}>
        <EmptyState
          icon="info"
          title="Dépense introuvable"
          description="Elle a peut-être été supprimée."
        />
      </Screen>
    );
  }
  // Les anciens bénéficiaires restent affichés même s'ils ont depuis refusé la sortie.
  const people = (participants.data ?? []).filter(
    (p) =>
      p.status !== 'declined' ||
      expense.shares.some((s) => s.userId === p.userId) ||
      p.userId === expense.paidBy,
  );

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        <ExpenseForm
          participants={people}
          currency={book.data.currency}
          currentUserId={me}
          initial={expense}
          submitLabel="Enregistrer"
          submitting={update.isPending}
          errorMessage={getActionErrorMessage(update.error) ?? getActionErrorMessage(remove.error)}
          onSubmit={(input) =>
            update.mutate({ expenseId, input }, { onSuccess: () => router.back() })
          }
        />
        <Button
          variant="danger"
          icon="delete"
          label="Supprimer la dépense"
          loading={remove.isPending}
          onPress={async () => {
            if (
              await confirm({
                title: `Supprimer « ${expense.title} » ?`,
                confirmLabel: 'Supprimer',
                destructive: true,
              })
            ) {
              remove.mutate(expenseId, { onSuccess: () => router.back() });
            }
          }}
        />
      </View>
    </Screen>
  );
}
