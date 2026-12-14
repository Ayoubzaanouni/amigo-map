import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  InlineMessage,
  ListItem,
  LoadingState,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { AudiencePicker, isAudienceEmpty, type Audience } from '@/features/audience';
import { getActionErrorMessage } from '@/features/auth';
import { useLivePositions } from '@/features/live-location';
import { PlaceSearch } from '@/features/locations';
import { useMyPlaces } from '@/features/saved-places';
import {
  formatDuration,
  isLate,
  TRIP_DURATIONS,
  TRIP_EXTENSIONS,
  tripSummary,
  useExtendTrip,
  useFinishTrip,
  useStartTrip,
  useTrips,
  type Trip,
} from '@/features/trips';
import { useTheme } from '@/theme';

interface Destination {
  label: string;
  lat: number;
  lng: number;
}

/** « Je rentre » : partager son trajet jusqu'à une destination, ou suivre celui d'un proche. */
export default function TripScreen() {
  const theme = useTheme();
  const trips = useTrips();
  const mine = trips.data?.find((t) => t.isMine) ?? null;
  const followed = (trips.data ?? []).filter((t) => !t.isMine);

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Je rentre' }} />
      <View style={{ gap: theme.spacing.lg }}>
        {trips.isPending ? <LoadingState /> : mine ? <MyTrip trip={mine} /> : <NewTripForm />}

        {followed.length > 0 ? (
          <>
            <SectionHeader title="Trajets que vous suivez" />
            <FollowedTrips trips={followed} />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

function MyTrip({ trip }: { trip: Trip }) {
  const theme = useTheme();
  const extend = useExtendTrip();
  const finish = useFinishTrip();
  const error = [extend, finish].map((m) => getActionErrorMessage(m.error)).find(Boolean);

  return (
    <View style={{ gap: theme.spacing.md }}>
      <Card>
        <AppText variant="label" color="textMuted">
          En route vers
        </AppText>
        <AppText variant="title">{trip.destinationLabel}</AppText>
        <AppText color={isLate(trip) ? 'danger' : 'text'}>{tripSummary(trip)}</AppText>
        <AppText variant="caption" color="textMuted">
          Vos proches sont prévenus à votre arrivée (à moins de 150 m) ou si vous avez plus de 10
          min de retard.
        </AppText>
      </Card>
      {error ? <InlineMessage tone="error" message={error} /> : null}
      <Button
        icon="check"
        label="Je suis arrivé·e"
        loading={finish.isPending && finish.variables?.arrived === true}
        onPress={() => finish.mutate({ tripId: trip.id, arrived: true })}
      />
      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
        {TRIP_EXTENSIONS.map((minutes) => (
          <View key={minutes} style={{ flex: 1 }}>
            <Button
              variant="secondary"
              icon="timer"
              label={`+${minutes} min`}
              loading={extend.isPending && extend.variables?.minutes === minutes}
              onPress={() => extend.mutate({ tripId: trip.id, minutes })}
            />
          </View>
        ))}
      </View>
      <Button
        variant="ghost"
        icon="stop"
        label="Annuler le trajet"
        loading={finish.isPending && finish.variables?.arrived === false}
        onPress={() => finish.mutate({ tripId: trip.id, arrived: false })}
      />
    </View>
  );
}

function NewTripForm() {
  const theme = useTheme();
  const places = useMyPlaces();
  const start = useStartTrip();
  const [destination, setDestination] = useState<Destination | null>(null);
  const [minutes, setMinutes] = useState(20);
  const [audience, setAudience] = useState<Audience>({ mode: 'people', recipientIds: [] });
  const error = getActionErrorMessage(start.error);

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <AppText color="textMuted">
        Partagez votre position jusqu’à destination. Vos proches sont prévenus à votre arrivée, ou
        si vous avez du retard.
      </AppText>

      <SectionHeader title="Destination" />
      {destination ? (
        <Card>
          <ListItem
            title={destination.label}
            trailing={
              <Button
                variant="ghost"
                label="Changer"
                fullWidth={false}
                onPress={() => setDestination(null)}
              />
            }
          />
        </Card>
      ) : (
        <View style={{ gap: theme.spacing.sm }}>
          {(places.data ?? []).length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
              {(places.data ?? []).map((place) => (
                <Chip
                  key={place.id}
                  label={`${place.emoji} ${place.name}`}
                  onPress={() =>
                    setDestination({
                      label: `${place.emoji} ${place.name}`,
                      lat: place.lat,
                      lng: place.lng,
                    })
                  }
                />
              ))}
            </View>
          ) : null}
          <PlaceSearch
            kind="address"
            label="Ou une adresse"
            placeholder="12 rue de la Paix, Paris"
            onSelect={(place) =>
              setDestination({ label: place.label, lat: place.lat, lng: place.lng })
            }
          />
        </View>
      )}

      <SectionHeader title="Arrivée prévue dans" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {TRIP_DURATIONS.map((value) => (
          <Chip
            key={value}
            label={formatDuration(value)}
            active={value === minutes}
            onPress={() => setMinutes(value)}
          />
        ))}
      </View>

      <SectionHeader title="Proches qui suivent le trajet" />
      <AudiencePicker value={audience} onChange={setAudience} />

      {error ? <InlineMessage tone="error" message={error} /> : null}
      <Button
        icon="place"
        label="Partir"
        disabled={!destination || isAudienceEmpty(audience)}
        loading={start.isPending}
        onPress={() =>
          destination &&
          start.mutate({
            destinationLabel: destination.label,
            destLat: destination.lat,
            destLng: destination.lng,
            expectedMinutes: minutes,
            recipientIds: audience.mode === 'people' ? audience.recipientIds : [],
            groupId: audience.mode === 'group' ? audience.groupId : null,
          })
        }
      />
      <AppText variant="caption" color="textMuted" align="center">
        Votre position en direct est partagée jusqu’à votre arrivée, puis le partage s’arrête tout
        seul.
      </AppText>
    </View>
  );
}

function FollowedTrips({ trips }: { trips: Trip[] }) {
  const live = useLivePositions();
  return (
    <Card>
      {trips.map((trip) => {
        const position = live.data?.find((p) => p.userId === trip.ownerId);
        return (
          <ListItem
            key={trip.id}
            title={`${trip.displayName} → ${trip.destinationLabel}`}
            subtitle={tripSummary(trip)}
            leading={<Avatar name={trip.displayName} uri={trip.avatarUrl} size={40} />}
            trailing={isLate(trip) ? <Badge label="Retard" tone="danger" /> : null}
            onPress={() =>
              router.navigate({
                pathname: '/',
                params: {
                  focusLat: String(position?.lat ?? trip.destLat),
                  focusLng: String(position?.lng ?? trip.destLng),
                },
              })
            }
            accessibilityHint="Affiche la personne sur la carte"
          />
        );
      })}
    </Card>
  );
}

function Chip({
  label,
  active = false,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={{
        paddingHorizontal: theme.spacing.md,
        paddingVertical: theme.spacing.sm,
        borderRadius: theme.radius.full,
        borderWidth: 1,
        borderColor: active ? theme.colors.primary : theme.colors.border,
        backgroundColor: active ? theme.colors.primaryMuted : theme.colors.surface,
      }}>
      <AppText color={active ? 'primary' : 'text'}>{label}</AppText>
    </Pressable>
  );
}
