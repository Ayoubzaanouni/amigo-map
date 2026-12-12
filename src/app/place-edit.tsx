import * as Location from 'expo-location';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  AppText,
  Avatar,
  Button,
  Card,
  InlineMessage,
  ListItem,
  Screen,
  SectionHeader,
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { CheckCircle, toggleId } from '@/features/audience';
import { getActionErrorMessage } from '@/features/auth';
import { useFriendships } from '@/features/friends';
import { requestForegroundPermission } from '@/features/live-location';
import { PlaceSearch } from '@/features/locations';
import {
  PLACE_EMOJIS,
  RADIUS_OPTIONS,
  useDeletePlace,
  useMyPlaces,
  useSavePlace,
  type SavedPlace,
} from '@/features/saved-places';
import { useTheme } from '@/theme';
import { confirm } from '@/utils/confirm';

function PlaceForm({ initial }: { initial: SavedPlace | null }) {
  const theme = useTheme();
  const friends = useFriendships();
  const save = useSavePlace();
  const remove = useDeletePlace();
  const [name, setName] = useState(initial?.name ?? '');
  const [emoji, setEmoji] = useState(initial?.emoji ?? '🏠');
  const [radius, setRadius] = useState<number>(initial?.radiusM ?? 200);
  const [coords, setCoords] = useState<{ lat: number; lng: number; label: string } | null>(
    initial ? { lat: initial.lat, lng: initial.lng, label: 'Position enregistrée' } : null,
  );
  const [recipients, setRecipients] = useState<string[]>(initial?.recipientIds ?? []);
  const [locating, setLocating] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const error =
    localError ?? getActionErrorMessage(save.error) ?? getActionErrorMessage(remove.error);
  const accepted = (friends.data ?? []).filter((f) => f.status === 'accepted');

  const pickCurrentPosition = async () => {
    setLocalError(null);
    setLocating(true);
    try {
      if (!(await requestForegroundPermission())) {
        setLocalError('Autorisez la localisation pour utiliser votre position actuelle.');
        return;
      }
      const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setCoords({
        lat: current.coords.latitude,
        lng: current.coords.longitude,
        label: 'Ma position actuelle',
      });
    } catch {
      setLocalError('Position introuvable. Cherchez plutôt l’adresse.');
    } finally {
      setLocating(false);
    }
  };

  const submit = () => {
    if (!name.trim()) return setLocalError('Donnez un nom au lieu.');
    if (!coords) return setLocalError('Choisissez l’emplacement du lieu.');
    setLocalError(null);
    save.mutate(
      {
        id: initial?.id ?? null,
        name: name.trim(),
        emoji,
        lat: coords.lat,
        lng: coords.lng,
        radiusM: radius,
        recipientIds: recipients,
      },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <TextField
        label="Nom"
        placeholder="Maison, travail…"
        value={name}
        onChangeText={setName}
        maxLength={50}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {PLACE_EMOJIS.map((e) => (
          <Pressable
            key={e}
            accessibilityRole="radio"
            accessibilityState={{ checked: e === emoji }}
            accessibilityLabel={`Icône ${e}`}
            onPress={() => setEmoji(e)}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 2,
              borderColor: e === emoji ? theme.colors.primary : theme.colors.border,
            }}>
            <AppText>{e}</AppText>
          </Pressable>
        ))}
      </View>

      <SectionHeader title="Emplacement" />
      {coords ? <AppText variant="bodyStrong">📍 {coords.label}</AppText> : null}
      <Button
        variant="secondary"
        icon="myLocation"
        label="Utiliser ma position actuelle"
        loading={locating}
        onPress={() => void pickCurrentPosition()}
      />
      <PlaceSearch
        kind="address"
        label="Ou cherchez une adresse"
        placeholder="10 rue de Rivoli, Paris"
        onSelect={(p) => setCoords({ lat: p.lat, lng: p.lng, label: p.label })}
      />

      <SectionHeader title="Rayon" />
      <SegmentedControl
        accessibilityLabel="Rayon de détection"
        options={RADIUS_OPTIONS.map((r) => ({ value: String(r), label: `${r} m` }))}
        value={String(radius)}
        onChange={(v) => setRadius(Number(v))}
      />

      <SectionHeader title="Prévenir" />
      {accepted.length === 0 ? (
        <AppText color="textMuted">Ajoutez des amis pour pouvoir les prévenir.</AppText>
      ) : (
        <Card>
          {accepted.map((f) => (
            <ListItem
              key={f.userId}
              title={f.displayName}
              subtitle={`@${f.username}`}
              leading={<Avatar name={f.displayName} uri={f.avatarUrl} size={32} />}
              trailing={<CheckCircle checked={recipients.includes(f.userId)} />}
              onPress={() => setRecipients((r) => toggleId(r, f.userId))}
            />
          ))}
        </Card>
      )}

      {error ? <InlineMessage tone="error" message={error} /> : null}
      <Button label="Enregistrer" loading={save.isPending} onPress={submit} />
      {initial ? (
        <Button
          variant="danger"
          icon="delete"
          label="Supprimer le lieu"
          loading={remove.isPending}
          onPress={async () => {
            if (
              await confirm({
                title: `Supprimer « ${initial.name} » ?`,
                confirmLabel: 'Supprimer',
                destructive: true,
              })
            ) {
              remove.mutate(initial.id, { onSuccess: () => router.back() });
            }
          }}
        />
      ) : null}
    </View>
  );
}

export default function PlaceEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const places = useMyPlaces();
  const initial = id ? ((places.data ?? []).find((p) => p.id === id) ?? null) : null;
  return (
    <Screen edges={['bottom']}>
      <Stack.Screen
        options={{ title: id ? 'Modifier le lieu' : 'Nouveau lieu', headerShown: true }}
      />
      {id && places.isPending ? null : <PlaceForm key={initial?.id ?? 'new'} initial={initial} />}
    </Screen>
  );
}
