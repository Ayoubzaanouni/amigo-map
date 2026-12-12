import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import {
  AppText,
  Avatar,
  Button,
  Card,
  InlineMessage,
  ListItem,
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { CheckCircle } from '@/features/audience';
import { useTheme } from '@/theme';

import { EXPENSE_CATEGORIES } from '../constants';
import { centsToInput, formatMoney, parseAmount, splitEqually } from '../services/money';
import type { Expense, ExpenseCategory, ExpenseInput } from '../types';

export interface ExpenseParticipant {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface ExpenseFormProps {
  participants: readonly ExpenseParticipant[];
  currency: string;
  currentUserId: string;
  initial?: Expense;
  submitLabel: string;
  submitting: boolean;
  errorMessage: string | null;
  onSubmit: (input: ExpenseInput) => void;
}

type Mode = 'equal' | 'amounts';

/** Formulaire d'une dépense : montant, payeur, bénéficiaires, partage égal ou personnalisé. */
export function ExpenseForm({
  participants,
  currency,
  currentUserId,
  initial,
  submitLabel,
  submitting,
  errorMessage,
  onSubmit,
}: ExpenseFormProps) {
  const theme = useTheme();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [amountText, setAmountText] = useState(initial ? centsToInput(initial.amountCents) : '');
  const [paidBy, setPaidBy] = useState(initial?.paidBy ?? currentUserId);
  const [category, setCategory] = useState<ExpenseCategory>(initial?.category ?? 'food');
  const [selected, setSelected] = useState<string[]>(
    initial ? initial.shares.map((s) => s.userId) : participants.map((p) => p.userId),
  );
  const [mode, setMode] = useState<Mode>(initial?.splitMode ?? 'equal');
  const [customTexts, setCustomTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries((initial?.shares ?? []).map((s) => [s.userId, centsToInput(s.amountCents)])),
  );
  const [submitted, setSubmitted] = useState(false);

  const amountCents = parseAmount(amountText);
  const equalShares = useMemo(
    () =>
      amountCents && selected.length > 0
        ? splitEqually(amountCents, selected)
        : new Map<string, number>(),
    [amountCents, selected],
  );
  const customCents = selected.map((id) => (customTexts[id] ? parseAmount(customTexts[id]!) : 0));
  const customValid = customCents.every((c) => c !== null);
  const customTotal = customCents.reduce<number>((sum, c) => sum + (c ?? 0), 0);
  const remaining = (amountCents ?? 0) - customTotal;

  const errors = {
    title: title.trim().length === 0 ? 'Donnez un nom à la dépense.' : null,
    amount: amountCents === null ? 'Montant invalide (ex. 12,50).' : null,
    beneficiaries: selected.length === 0 ? 'Choisissez au moins une personne.' : null,
    custom:
      mode === 'amounts' && amountCents !== null && (!customValid || remaining !== 0)
        ? `Les parts doivent totaliser ${formatMoney(amountCents, currency)} (reste : ${formatMoney(remaining, currency)}).`
        : null,
  };
  const hasError = Object.values(errors).some(Boolean);

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const submit = () => {
    setSubmitted(true);
    if (hasError || amountCents === null) return;
    onSubmit({
      title: title.trim(),
      amountCents,
      paidBy,
      category,
      beneficiaries: selected,
      amounts: mode === 'amounts' ? customCents.map((c) => c ?? 0) : null,
    });
  };

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <TextField
        label="Dépense"
        placeholder="Restaurant, essence, location…"
        value={title}
        onChangeText={setTitle}
        maxLength={100}
        error={submitted ? (errors.title ?? undefined) : undefined}
      />
      <TextField
        label={`Montant (${currency})`}
        placeholder="0,00"
        keyboardType="decimal-pad"
        value={amountText}
        onChangeText={setAmountText}
        error={submitted ? (errors.amount ?? undefined) : undefined}
      />

      <View style={{ gap: theme.spacing.sm }}>
        <AppText variant="label" color="textMuted">
          Catégorie
        </AppText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: theme.spacing.sm }}>
          {EXPENSE_CATEGORIES.map((c) => {
            const active = c.value === category;
            return (
              <Pressable
                key={c.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => setCategory(c.value)}
                style={{
                  paddingHorizontal: theme.spacing.md,
                  paddingVertical: theme.spacing.sm,
                  borderRadius: theme.radius.full,
                  borderWidth: 1,
                  borderColor: active ? theme.colors.primary : theme.colors.border,
                  backgroundColor: active ? theme.colors.primaryMuted : theme.colors.surface,
                }}>
                <AppText variant="label" color={active ? 'primary' : 'text'}>
                  {c.emoji} {c.label}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={{ gap: theme.spacing.sm }}>
        <AppText variant="label" color="textMuted">
          Payé par
        </AppText>
        <Card>
          {participants.map((p) => (
            <ListItem
              key={p.userId}
              title={p.userId === currentUserId ? `${p.displayName} (vous)` : p.displayName}
              leading={<Avatar name={p.displayName} uri={p.avatarUrl} size={32} />}
              trailing={<CheckCircle checked={paidBy === p.userId} />}
              onPress={() => setPaidBy(p.userId)}
            />
          ))}
        </Card>
      </View>

      <View style={{ gap: theme.spacing.sm }}>
        <AppText variant="label" color="textMuted">
          Pour qui
        </AppText>
        <SegmentedControl
          accessibilityLabel="Mode de partage"
          options={[
            { value: 'equal', label: 'Parts égales' },
            { value: 'amounts', label: 'Montants' },
          ]}
          value={mode}
          onChange={setMode}
        />
        <Card>
          {participants.map((p) => {
            const isSelected = selected.includes(p.userId);
            return (
              <View
                key={p.userId}
                style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={p.displayName}
                  onPress={() => toggle(p.userId)}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: theme.spacing.sm,
                    minHeight: 44,
                  }}>
                  <CheckCircle checked={isSelected} />
                  <Avatar name={p.displayName} uri={p.avatarUrl} size={28} />
                  <AppText style={{ flex: 1 }} numberOfLines={1}>
                    {p.displayName}
                  </AppText>
                </Pressable>
                {isSelected ? (
                  mode === 'equal' ? (
                    <AppText color="textMuted">
                      {formatMoney(equalShares.get(p.userId) ?? 0, currency)}
                    </AppText>
                  ) : (
                    <TextInput
                      accessibilityLabel={`Part de ${p.displayName}`}
                      keyboardType="decimal-pad"
                      placeholder="0,00"
                      placeholderTextColor={theme.colors.textMuted}
                      value={customTexts[p.userId] ?? ''}
                      onChangeText={(v) => setCustomTexts((t) => ({ ...t, [p.userId]: v }))}
                      style={[
                        theme.typography.body,
                        {
                          width: 96,
                          textAlign: 'right',
                          color: theme.colors.text,
                          borderBottomWidth: 1,
                          borderBottomColor: theme.colors.border,
                          paddingVertical: 4,
                        },
                      ]}
                    />
                  )
                ) : null}
              </View>
            );
          })}
        </Card>
        {mode === 'amounts' && amountCents !== null ? (
          <AppText variant="caption" color={remaining === 0 ? 'success' : 'warning'}>
            {remaining === 0
              ? 'Tout est réparti.'
              : `Reste à répartir : ${formatMoney(remaining, currency)}`}
          </AppText>
        ) : null}
        {submitted && (errors.beneficiaries || errors.custom) ? (
          <InlineMessage tone="error" message={(errors.beneficiaries ?? errors.custom)!} />
        ) : null}
      </View>

      {errorMessage ? <InlineMessage tone="error" message={errorMessage} /> : null}
      <Button label={submitLabel} loading={submitting} onPress={submit} />
    </View>
  );
}
