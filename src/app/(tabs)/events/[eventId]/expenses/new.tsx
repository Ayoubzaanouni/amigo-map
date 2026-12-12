import { router, useLocalSearchParams } from 'expo-router';

import { LoadingState, Screen } from '@/components/ui';
import { getActionErrorMessage, useCurrentUserId } from '@/features/auth';
import { useEventParticipants } from '@/features/events';
import { ExpenseForm, useAddExpense, useExpenseBook } from '@/features/expenses';

export default function NewExpenseScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const me = useCurrentUserId();
  const book = useExpenseBook(eventId);
  const participants = useEventParticipants(eventId);
  const add = useAddExpense(book.data?.id ?? '');

  if (book.isPending || participants.isPending || !book.data) return <LoadingState />;
  const people = (participants.data ?? []).filter((p) => p.status !== 'declined');

  return (
    <Screen edges={['bottom']}>
      <ExpenseForm
        participants={people}
        currency={book.data.currency}
        currentUserId={me}
        submitLabel="Ajouter la dépense"
        submitting={add.isPending}
        errorMessage={getActionErrorMessage(add.error)}
        onSubmit={(input) => add.mutate(input, { onSuccess: () => router.back() })}
      />
    </Screen>
  );
}
