import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { FormTextField } from '@/components/form/form-text-field';
import { AppText, Button, InlineMessage } from '@/components/ui';
import { useTheme } from '@/theme';

import { GROUP_COLORS } from '../constants';
import { groupFormSchema, type GroupFormValues } from '../schemas/group-schemas';
import type { GroupInput } from '../types';
import { ColorPicker } from './color-picker';

export interface GroupFormProps {
  initialValues?: Partial<GroupFormValues>;
  submitLabel: string;
  submitting: boolean;
  errorMessage: string | null;
  onSubmit: (input: GroupInput) => void;
}

/** Formulaire de création / modification d'un groupe. */
export function GroupForm({
  initialValues,
  submitLabel,
  submitting,
  errorMessage,
  onSubmit,
}: GroupFormProps) {
  const theme = useTheme();
  const { control, handleSubmit } = useForm<GroupFormValues>({
    resolver: zodResolver(groupFormSchema),
    defaultValues: { name: '', description: '', color: GROUP_COLORS[0], ...initialValues },
  });
  const submit = () =>
    void handleSubmit((v) =>
      onSubmit({ name: v.name.trim(), description: v.description.trim() || null, color: v.color }),
    )();

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <FormTextField
        control={control}
        name="name"
        label="Nom du groupe"
        placeholder="Amis d’enfance"
      />
      <FormTextField
        control={control}
        name="description"
        label="Description (facultatif)"
        multiline
        maxLength={280}
        style={{ minHeight: 72, textAlignVertical: 'top' }}
      />
      <View style={{ gap: theme.spacing.sm }}>
        <AppText variant="label" color="textMuted">
          Couleur sur la carte
        </AppText>
        <Controller
          control={control}
          name="color"
          render={({ field }) => <ColorPicker value={field.value} onChange={field.onChange} />}
        />
      </View>
      {errorMessage ? <InlineMessage tone="error" message={errorMessage} /> : null}
      <Button label={submitLabel} loading={submitting} onPress={submit} />
    </View>
  );
}
