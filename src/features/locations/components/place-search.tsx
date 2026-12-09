import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Icon, ListItem, TextField } from '@/components/ui';
import { toAppError } from '@/errors';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useTheme } from '@/theme';

import { useGeocode } from '../hooks/use-locations';
import type { Place } from '../types';

export interface PlaceSearchProps {
  kind: 'city' | 'address';
  label: string;
  placeholder?: string;
  near?: { lat: number; lng: number };
  onSelect: (place: Place) => void;
}

/**
 * Recherche de ville ou d'adresse. Saisie temporisée (600 ms, 3 caractères
 * minimum) : respecte les limites des géocodeurs publics.
 */
export function PlaceSearch({ kind, label, placeholder, near, onSelect }: PlaceSearchProps) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query, 600);
  const search = useGeocode({ kind, query: debounced, near });
  const ready = debounced.trim().length >= 3;

  return (
    <View style={{ gap: theme.spacing.sm }}>
      <TextField
        label={label}
        placeholder={placeholder}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        returnKeyType="search"
      />
      {!ready ? null : search.isPending ? (
        <AppText color="textMuted">Recherche…</AppText>
      ) : search.isError ? (
        <AppText color="danger">{toAppError(search.error).userMessage}</AppText>
      ) : search.data.length === 0 ? (
        <AppText color="textMuted">Aucun résultat. Essayez une autre orthographe.</AppText>
      ) : (
        <View>
          {search.data.map((place) => (
            <ListItem
              key={`${place.lat},${place.lng},${place.label}`}
              title={place.name}
              subtitle={place.label}
              leading={
                <Icon name={kind === 'city' ? 'location' : 'pin'} size={20} color="primary" />
              }
              onPress={() => onSelect(place)}
            />
          ))}
        </View>
      )}
      <AppText variant="caption" color="textMuted">
        Recherche fournie par OpenStreetMap (Photon / Nominatim).
      </AppText>
    </View>
  );
}
