import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { AppText, Avatar, ListItem, TextField } from '@/components/ui';
import { toAppError } from '@/errors';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useTheme } from '@/theme';

import { useFindPerson } from '../hooks/use-friends';
import type { PersonSummary } from '../types';

export interface PersonSearchProps {
  /** Action proposée pour la personne trouvée (inviter, ajouter…). */
  renderAction: (person: PersonSummary) => ReactNode;
  excludeUserIds?: readonly string[];
}

/** Recherche d'une personne par pseudo exact (les profils privés restent trouvables). */
export function PersonSearch({ renderAction, excludeUserIds = [] }: PersonSearchProps) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query, 400);
  const search = useFindPerson(debounced);
  const person = search.data;

  return (
    <View style={{ gap: theme.spacing.sm }}>
      <TextField
        label="Pseudo exact"
        placeholder="ex. lea.martin"
        autoCapitalize="none"
        autoCorrect={false}
        value={query}
        onChangeText={setQuery}
      />
      {debounced.trim().length >= 3 ? (
        search.isPending ? (
          <AppText color="textMuted">Recherche…</AppText>
        ) : search.isError ? (
          <AppText color="danger">{toAppError(search.error).userMessage}</AppText>
        ) : person ? (
          <ListItem
            title={person.displayName}
            subtitle={`@${person.username}`}
            leading={<Avatar name={person.displayName} uri={person.avatarUrl} size={40} />}
            trailing={
              excludeUserIds.includes(person.userId) ? (
                <AppText variant="caption" color="textMuted">
                  Déjà présent
                </AppText>
              ) : (
                renderAction(person)
              )
            }
          />
        ) : (
          <AppText color="textMuted">Aucun utilisateur avec ce pseudo.</AppText>
        )
      ) : null}
    </View>
  );
}
