import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { DateTimeField } from '@/components/form/date-time-field';
import { FormTextField } from '@/components/form/form-text-field';
import { AppText, Button, Card, InlineMessage, ListItem, Icon } from '@/components/ui';
import { PlaceSearch } from '@/features/locations';
import { useTheme } from '@/theme';

import { eventFormSchema, type EventFormValues } from '../schemas/event-schemas';
import { formValuesToEventInput } from '../services/event-format';
import type { EventInput } from '../types';

export interface EventFormProps {
  initialValues?: Partial<EventFormValues>;
  submitLabel: string;
  submitting: boolean;
  errorMessage: string | null;
  /** Contenu inséré avant le bouton (ex. choix des invités). */
  footer?: React.ReactNode;
  onSubmit: (input: EventInput) => void;
}

/** Formulaire de sortie : nom, description, date et heure, lieu, informations. */
export function EventForm({
  initialValues,
  submitLabel,
  submitting,
  errorMessage,
  footer,
  onSubmit,
}: EventFormProps) {
  const theme = useTheme();
  const [searchingPlace, setSearchingPlace] = useState(false);
  const { control, handleSubmit, setValue } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: '',
      description: '',
      placeName: '',
      place: null,
      startsAt: null,
      endsAt: null,
      extraInfo: '',
      ...initialValues,
    },
  });
  const place = useWatch({ control, name: 'place' });
  const startsAt = useWatch({ control, name: 'startsAt' });
  const submit = () => void handleSubmit((values) => onSubmit(formValuesToEventInput(values)))();

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <FormTextField
        control={control}
        name="title"
        label="Nom de la sortie"
        placeholder="Restaurant vendredi soir"
      />
      <Controller
        control={control}
        name="startsAt"
        render={({ field, fieldState }) => (
          <DateTimeField
            label="Date et heure"
            value={field.value}
            onChange={field.onChange}
            minimumDate={new Date()}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="endsAt"
        render={({ field, fieldState }) => (
          <DateTimeField
            label="Fin (facultatif)"
            value={field.value}
            onChange={field.onChange}
            minimumDate={startsAt ?? new Date()}
            placeholder="Non précisée"
            error={fieldState.error?.message}
          />
        )}
      />

      <View style={{ gap: theme.spacing.sm }}>
        <AppText variant="label" color="textMuted">
          Lieu de rendez-vous
        </AppText>
        <FormTextField
          control={control}
          name="placeName"
          label="Nom du lieu"
          placeholder="Chez Janou, parc des Buttes-Chaumont…"
        />
        {place?.address ? (
          <Card>
            <ListItem
              title={place.address}
              subtitle="Adresse sur la carte"
              leading={<Icon name="pin" color="primary" />}
              trailing={
                <Button
                  variant="ghost"
                  label="Retirer"
                  fullWidth={false}
                  onPress={() => setValue('place', null)}
                />
              }
            />
          </Card>
        ) : searchingPlace ? (
          <PlaceSearch
            kind="address"
            label="Adresse"
            placeholder="2 rue Roger Verlomme, Paris"
            onSelect={(p) => {
              setValue('place', { name: p.name, address: p.label, lat: p.lat, lng: p.lng });
              setSearchingPlace(false);
            }}
          />
        ) : (
          <Button
            variant="secondary"
            icon="pin"
            label="Ajouter l’adresse (facultatif)"
            onPress={() => setSearchingPlace(true)}
          />
        )}
      </View>

      <FormTextField
        control={control}
        name="description"
        label="Description"
        multiline
        style={{ minHeight: 72, textAlignVertical: 'top' }}
      />
      <FormTextField
        control={control}
        name="extraInfo"
        label="Informations complémentaires"
        placeholder="Réservation, budget, dress code…"
        multiline
        style={{ minHeight: 56, textAlignVertical: 'top' }}
      />
      {footer}
      {errorMessage ? <InlineMessage tone="error" message={errorMessage} /> : null}
      <Button label={submitLabel} loading={submitting} onPress={submit} />
    </View>
  );
}
