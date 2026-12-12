import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Icon,
  InlineMessage,
  ListItem,
  Screen,
  SectionHeader,
  TextField,
} from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import {
  cleanPollOptions,
  POLL_MAX_OPTIONS,
  POLL_MIN_OPTIONS,
  useCreatePoll,
} from '@/features/chat';
import { useTheme } from '@/theme';

/** Créer un sondage dans une conversation (date, lieu, activité…). */
export default function NewPollScreen() {
  const theme = useTheme();
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const create = useCreatePoll(conversationId);

  const cleaned = cleanPollOptions(options);
  const canCreate = question.trim().length > 0 && cleaned.length >= POLL_MIN_OPTIONS;
  const error = getActionErrorMessage(create.error);

  const setOption = (index: number, value: string) =>
    setOptions((current) => current.map((o, i) => (i === index ? value : o)));

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        <TextField
          label="Question"
          placeholder="Quel soir pour le resto ?"
          value={question}
          onChangeText={setQuestion}
          maxLength={200}
          autoFocus
        />

        <SectionHeader title={`Options (${cleaned.length}/${POLL_MAX_OPTIONS})`} />
        <View style={{ gap: theme.spacing.sm }}>
          {options.map((option, index) => (
            <View
              key={index}
              style={{ flexDirection: 'row', alignItems: 'flex-end', gap: theme.spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextField
                  label={`Option ${index + 1}`}
                  placeholder={index === 0 ? 'Vendredi' : index === 1 ? 'Samedi' : 'Autre choix'}
                  value={option}
                  onChangeText={(v) => setOption(index, v)}
                  maxLength={100}
                />
              </View>
              {options.length > POLL_MIN_OPTIONS ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Retirer l’option ${index + 1}`}
                  onPress={() => setOptions((current) => current.filter((_, i) => i !== index))}
                  style={{ padding: theme.spacing.sm, marginBottom: 4 }}>
                  <Icon name="close" color="textMuted" />
                </Pressable>
              ) : null}
            </View>
          ))}
          {options.length < POLL_MAX_OPTIONS ? (
            <Button
              variant="ghost"
              icon="add"
              label="Ajouter une option"
              onPress={() => setOptions((current) => [...current, ''])}
            />
          ) : null}
        </View>

        <Card>
          <ListItem
            title="Plusieurs choix possibles"
            subtitle="Chacun peut cocher plusieurs options."
            trailing={
              <Switch
                accessibilityLabel="Plusieurs choix possibles"
                value={allowMultiple}
                onValueChange={setAllowMultiple}
                trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
              />
            }
          />
        </Card>

        {error ? <InlineMessage tone="error" message={error} /> : null}
        <Button
          icon="poll"
          label="Publier le sondage"
          disabled={!canCreate}
          loading={create.isPending}
          onPress={() =>
            create.mutate(
              { question: question.trim(), options: cleaned, allowMultiple },
              { onSuccess: () => router.back() },
            )
          }
        />
        <AppText variant="caption" color="textMuted" align="center">
          Les membres de la conversation voient qui a voté pour quoi. Vous pourrez clore le sondage
          à tout moment.
        </AppText>
      </View>
    </Screen>
  );
}
