import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  AppText,
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  InlineMessage,
  ListItem,
  LoadingState,
  Screen,
  SectionHeader,
  SegmentedControl,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { getActionErrorMessage, useCurrentUserId } from '@/features/auth';
import {
  CATEGORY_BY_VALUE,
  CURRENCIES,
  formatMoney,
  suggestSettlements,
  useAddSettlement,
  useBalances,
  useCreateExpenseBook,
  useDeleteSettlement,
  useExpenseBook,
  useExpenses,
  useSettlements,
} from '@/features/expenses';
import { useTheme } from '@/theme';
import { confirm } from '@/utils/confirm';

type Tab = 'expenses' | 'balances';

/** Création du carnet : choix de la devise (une par sortie). */
function CreateBook({ eventId }: { eventId: string }) {
  const theme = useTheme();
  const [currency, setCurrency] = useState<string>('EUR');
  const create = useCreateExpenseBook(eventId);
  const error = getActionErrorMessage(create.error);
  return (
    <View style={{ gap: theme.spacing.lg }}>
      <EmptyState
        icon="celebration"
        title="Partagez les dépenses de la sortie"
        description="Notez qui a payé quoi, pour qui : Amigo calcule les soldes et le minimum de remboursements."
      />
      <AppText variant="label" color="textMuted">
        Devise
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {CURRENCIES.map((c) => (
          <Pressable
            key={c}
            accessibilityRole="radio"
            accessibilityState={{ checked: c === currency }}
            onPress={() => setCurrency(c)}
            style={{
              paddingHorizontal: theme.spacing.md,
              paddingVertical: theme.spacing.sm,
              borderRadius: theme.radius.full,
              borderWidth: 1,
              borderColor: c === currency ? theme.colors.primary : theme.colors.border,
              backgroundColor: c === currency ? theme.colors.primaryMuted : theme.colors.surface,
            }}>
            <AppText variant="label" color={c === currency ? 'primary' : 'text'}>
              {c}
            </AppText>
          </Pressable>
        ))}
      </View>
      {error ? <InlineMessage tone="error" message={error} /> : null}
      <Button
        label="Créer le carnet de dépenses"
        loading={create.isPending}
        onPress={() => create.mutate(currency)}
      />
    </View>
  );
}

export default function ExpensesScreen() {
  const theme = useTheme();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const me = useCurrentUserId();
  const [tab, setTab] = useState<Tab>('expenses');
  const book = useExpenseBook(eventId);
  const bookId = book.data?.id;
  const expenses = useExpenses(bookId);
  const balances = useBalances(bookId);
  const settlements = useSettlements(bookId);
  const addSettlement = useAddSettlement(bookId ?? '');
  const deleteSettlement = useDeleteSettlement();
  const error =
    getActionErrorMessage(addSettlement.error) ?? getActionErrorMessage(deleteSettlement.error);

  if (book.isPending) return <LoadingState />;
  if (book.isError)
    return (
      <ErrorState message={toAppError(book.error).userMessage} onRetry={() => book.refetch()} />
    );
  if (!book.data) {
    return (
      <Screen edges={['bottom']}>
        <CreateBook eventId={eventId} />
      </Screen>
    );
  }

  const currency = book.data.currency;
  const myBalance = balances.data?.find((b) => b.userId === me)?.balanceCents ?? 0;
  const transfers = suggestSettlements(balances.data ?? []);

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        <Card style={{ alignItems: 'center', gap: theme.spacing.xs }}>
          <AppText color="textMuted">Total des dépenses</AppText>
          <AppText variant="display">{formatMoney(book.data.totalCents, currency)}</AppText>
          <AppText
            variant="bodyStrong"
            color={myBalance > 0 ? 'success' : myBalance < 0 ? 'danger' : 'textMuted'}>
            {myBalance > 0
              ? `On vous doit ${formatMoney(myBalance, currency)}`
              : myBalance < 0
                ? `Vous devez ${formatMoney(-myBalance, currency)}`
                : 'Vous êtes à jour'}
          </AppText>
        </Card>

        <Button
          icon="add"
          label="Ajouter une dépense"
          onPress={() =>
            router.push({ pathname: '/events/[eventId]/expenses/new', params: { eventId } })
          }
        />

        <SegmentedControl
          accessibilityLabel="Affichage"
          options={[
            { value: 'expenses', label: `Dépenses (${book.data.expenseCount})` },
            { value: 'balances', label: 'Équilibre' },
          ]}
          value={tab}
          onChange={setTab}
        />
        {error ? <InlineMessage tone="error" message={error} /> : null}

        {tab === 'expenses' ? (
          (expenses.data ?? []).length === 0 ? (
            <AppText color="textMuted" align="center">
              Aucune dépense pour l’instant.
            </AppText>
          ) : (
            <Card>
              {(expenses.data ?? []).map((x) => {
                const myShare = x.shares.find((s) => s.userId === me)?.amountCents ?? 0;
                return (
                  <ListItem
                    key={x.id}
                    title={`${CATEGORY_BY_VALUE[x.category].emoji} ${x.title}`}
                    subtitle={`Payé par ${x.paidBy === me ? 'vous' : x.payerName} · ${new Date(x.spentOn).toLocaleDateString('fr-FR')}${myShare ? ` · votre part ${formatMoney(myShare, currency)}` : ''}`}
                    trailing={
                      <AppText variant="bodyStrong">{formatMoney(x.amountCents, currency)}</AppText>
                    }
                    onPress={() =>
                      router.push({
                        pathname: '/events/[eventId]/expenses/[expenseId]',
                        params: { eventId, expenseId: x.id },
                      })
                    }
                  />
                );
              })}
            </Card>
          )
        ) : (
          <>
            <SectionHeader title="Soldes" />
            <Card>
              {(balances.data ?? []).map((b) => (
                <ListItem
                  key={b.userId}
                  title={b.userId === me ? `${b.displayName} (vous)` : b.displayName}
                  subtitle={`A payé ${formatMoney(b.paidCents, currency)} · part ${formatMoney(b.owedCents, currency)}`}
                  leading={<Avatar name={b.displayName} uri={b.avatarUrl} size={36} />}
                  trailing={
                    <AppText
                      variant="bodyStrong"
                      color={
                        b.balanceCents > 0 ? 'success' : b.balanceCents < 0 ? 'danger' : 'textMuted'
                      }>
                      {b.balanceCents > 0 ? '+' : ''}
                      {formatMoney(b.balanceCents, currency)}
                    </AppText>
                  }
                />
              ))}
            </Card>

            <SectionHeader title="Pour équilibrer" />
            {transfers.length === 0 ? (
              <AppText color="textMuted">Tout le monde est à jour.</AppText>
            ) : (
              <Card>
                {transfers.map((t) => (
                  <ListItem
                    key={`${t.fromUserId}-${t.toUserId}`}
                    title={`${t.fromUserId === me ? 'Vous' : t.fromName} → ${t.toUserId === me ? 'vous' : t.toName}`}
                    subtitle={formatMoney(t.amountCents, currency)}
                    trailing={
                      <Button
                        variant="ghost"
                        label="Remboursé"
                        fullWidth={false}
                        loading={addSettlement.isPending}
                        onPress={async () => {
                          if (
                            await confirm({
                              title: 'Marquer comme remboursé ?',
                              message: `${t.fromName} a remboursé ${formatMoney(t.amountCents, currency)} à ${t.toName}.`,
                              confirmLabel: 'Confirmer',
                            })
                          ) {
                            addSettlement.mutate({
                              from: t.fromUserId,
                              to: t.toUserId,
                              amountCents: t.amountCents,
                            });
                          }
                        }}
                      />
                    }
                  />
                ))}
              </Card>
            )}

            {(settlements.data ?? []).length > 0 ? (
              <>
                <SectionHeader title="Remboursements" />
                <Card>
                  {(settlements.data ?? []).map((s) => (
                    <ListItem
                      key={s.id}
                      title={`${s.fromName} → ${s.toName}`}
                      subtitle={`${formatMoney(s.amountCents, currency)} · ${new Date(s.createdAt).toLocaleDateString('fr-FR')}`}
                      trailing={
                        <Button
                          variant="ghost"
                          label="Annuler"
                          fullWidth={false}
                          onPress={async () => {
                            if (
                              await confirm({
                                title: 'Annuler ce remboursement ?',
                                confirmLabel: 'Annuler le remboursement',
                                destructive: true,
                              })
                            ) {
                              deleteSettlement.mutate(s.id);
                            }
                          }}
                        />
                      }
                    />
                  ))}
                </Card>
              </>
            ) : null}
          </>
        )}
      </View>
    </Screen>
  );
}
