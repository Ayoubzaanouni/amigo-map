import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { minTouchTarget, useTheme } from '@/theme';

export interface DateTimeFieldProps {
  label: string;
  value: Date | null;
  onChange: (date: Date) => void;
  minimumDate?: Date;
  error?: string;
  placeholder?: string;
}

export function formatDateTime(date: Date): string {
  return date.toLocaleString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Choix d'une date et d'une heure : sélecteur compact natif sur iOS,
 * enchaînement des boîtes de dialogue date puis heure sur Android.
 */
export function DateTimeField({
  label,
  value,
  onChange,
  minimumDate,
  error,
  placeholder,
}: DateTimeFieldProps) {
  const theme = useTheme();

  const openAndroid = () => {
    const initial = value ?? minimumDate ?? new Date();
    DateTimePickerAndroid.open({
      value: initial,
      mode: 'date',
      minimumDate,
      onValueChange: (_e, date) => {
        DateTimePickerAndroid.open({
          value: date,
          mode: 'time',
          is24Hour: true,
          onValueChange: (_e2, time) => onChange(time),
        });
      },
    });
  };

  return (
    <View style={{ gap: theme.spacing.xs }}>
      <AppText variant="label" color="textMuted">
        {label}
      </AppText>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          value={value ?? minimumDate ?? new Date()}
          mode="datetime"
          display="compact"
          locale="fr-FR"
          minimumDate={minimumDate}
          onValueChange={(_e, date) => onChange(date)}
          style={{ alignSelf: 'flex-start' }}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label} : ${value ? formatDateTime(value) : 'non défini'}`}
          onPress={openAndroid}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.sm,
            minHeight: minTouchTarget + 4,
            paddingHorizontal: theme.spacing.md,
            borderWidth: 1,
            borderRadius: theme.radius.md,
            borderColor: error ? theme.colors.danger : theme.colors.border,
            backgroundColor: theme.colors.surface,
          }}>
          <Icon name="schedule" size={18} color="textMuted" />
          <AppText color={value ? 'text' : 'textMuted'}>
            {value ? formatDateTime(value) : (placeholder ?? 'Choisir')}
          </AppText>
        </Pressable>
      )}
      {error ? (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
