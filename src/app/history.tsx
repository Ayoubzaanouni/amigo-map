import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Switch, View } from 'react-native';

import {
  AppText,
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
  requestBackgroundPermission,
  startTracking,
  stopTracking,
  useTrackingStore,
} from '@/features/live-location';
import {
  dayLabel,
  dayRange,
  formatDistance,
  formatStay,
  formatTime,
  historyDays,
  placeNameAt,
  RETENTION_OPTIONS,
  toStops,
  trailBounds,
  trailCoordinates,
  trailDistance,
  useClearHistory,
  useHistorySettings,
  useLocationHistory,
  useSaveHistorySettings,
  type HistoryPoint,
  type HistorySettings,
  type RetentionDays,
} from '@/features/location-history';
import { AmigoMap, type AmigoMapHandle } from '@/features/map';
import { useMyPlaces } from '@/features/saved-places';
import { useTheme } from '@/theme';
import { confirm } from '@/utils/confirm';

const MAP_PADDING = { top: 40, bottom: 40, left: 40, right: 40 };

/** Historique des positions : le sien par jour, ou le parcours partagé d'un proche. */
export default function HistoryScreen() {
  const me = useCurrentUserId();
  const params = useLocalSearchParams<{ userId?: string; name?: string }>();
  if (params.userId && params.userId !== me) {
    return <FriendTrail userId={params.userId} name={params.name ?? 'Votre proche'} />;
  }
  return <MyHistory />;
}

function MyHistory() {
  const theme = useTheme();
  const settings = useHistorySettings();

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Historique' }} />
      <View style={{ gap: theme.spacing.lg }}>
        {settings.isPending ? (
          <LoadingState />
        ) : settings.isError ? (
          <ErrorState
            message={toAppError(settings.error).userMessage}
            onRetry={() => settings.refetch()}
          />
        ) : settings.data ? (
          <>
            <HistoryByDay retentionDays={settings.data.retentionDays} />
            <SettingsCard settings={settings.data} />
          </>
        ) : (
          <EnableHistory />
        )}
      </View>
    </Screen>
  );
}

function EnableHistory() {
  const theme = useTheme();
  const save = useSaveHistorySettings();
  const [settings, setSettings] = useState<HistorySettings>({
    retentionDays: 7,
    shareTrail: false,
  });
  const error = getActionErrorMessage(save.error);

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <AppText>
        Amigo enregistre vos déplacements pour que vous puissiez les revoir jour par jour, même sans
        partage en cours.
      </AppText>
      <AppText color="textMuted">
        Vous seul le voyez, sauf si vous l’autorisez ci-dessous. Le suivi consomme un peu de
        batterie. Vous pouvez l’effacer ou le désactiver à tout moment.
      </AppText>
      <SettingsFields value={settings} onChange={setSettings} />
      {error ? <InlineMessage tone="error" message={error} /> : null}
      <Button
        icon="history"
        label="Activer l’historique"
        loading={save.isPending}
        onPress={() =>
          save.mutate(settings, {
            // Sans « Toujours autoriser », l'historique s'arrête quand l'app est fermée.
            onSuccess: () => void requestBackgroundPermission().catch(() => undefined),
          })
        }
      />
    </View>
  );
}

function SettingsFields({
  value,
  onChange,
}: {
  value: HistorySettings;
  onChange: (next: HistorySettings) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.md }}>
      <SectionHeader title="Conservation" />
      <SegmentedControl
        accessibilityLabel="Durée de conservation"
        options={RETENTION_OPTIONS.map((o) => ({ value: String(o.value), label: o.label }))}
        value={String(value.retentionDays)}
        onChange={(days) => onChange({ ...value, retentionDays: Number(days) as RetentionDays })}
      />
      <Card>
        <ListItem
          title="Montrer mon parcours"
          subtitle="Les personnes qui voient ma position en direct voient aussi mon trajet depuis le début du partage"
          trailing={
            <Switch
              accessibilityLabel="Montrer mon parcours"
              value={value.shareTrail}
              onValueChange={(shareTrail) => onChange({ ...value, shareTrail })}
              trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
            />
          }
        />
      </Card>
    </View>
  );
}

function SettingsCard({ settings }: { settings: HistorySettings }) {
  const theme = useTheme();
  const save = useSaveHistorySettings();
  const clear = useClearHistory();
  const mode = useTrackingStore((s) => s.mode);
  const error = [save, clear].map((m) => getActionErrorMessage(m.error)).find(Boolean);

  return (
    <View style={{ gap: theme.spacing.md }}>
      <SettingsFields value={settings} onChange={(next) => save.mutate(next)} />
      {mode === 'foreground' ? (
        <Card style={{ gap: theme.spacing.sm }}>
          <AppText color="textMuted">
            Sans l’autorisation « Toujours », l’historique n’est enregistré que quand l’app est
            ouverte.
          </AppText>
          <Button
            variant="secondary"
            icon="myLocation"
            label="Autoriser en arrière-plan"
            onPress={async () => {
              if (await requestBackgroundPermission()) {
                await stopTracking();
                await startTracking().catch(() => undefined);
              }
            }}
          />
        </Card>
      ) : null}
      {error ? <InlineMessage tone="error" message={error} /> : null}
      <Button
        variant="secondary"
        icon="delete"
        label="Effacer l’historique"
        loading={clear.isPending}
        onPress={async () => {
          if (
            await confirm({
              title: 'Effacer l’historique ?',
              message: 'Toutes les positions enregistrées seront supprimées.',
              confirmLabel: 'Effacer',
              destructive: true,
            })
          ) {
            clear.mutate();
          }
        }}
      />
      <Button
        variant="ghost"
        icon="locationOff"
        label="Désactiver l’historique"
        loading={save.isPending && save.variables === null}
        onPress={async () => {
          if (
            await confirm({
              title: 'Désactiver l’historique ?',
              message: 'L’enregistrement s’arrête et l’historique est effacé.',
              confirmLabel: 'Désactiver',
              destructive: true,
            })
          ) {
            save.mutate(null);
          }
        }}
      />
    </View>
  );
}

function HistoryByDay({ retentionDays }: { retentionDays: RetentionDays }) {
  const theme = useTheme();
  const me = useCurrentUserId();
  const places = useMyPlaces();
  const days = historyDays(retentionDays);
  const [dayIndex, setDayIndex] = useState(0);
  const day = days[Math.min(dayIndex, days.length - 1)]!;
  const { from, to } = dayRange(day);
  const points = useLocationHistory(me, from, to);

  return (
    <View style={{ gap: theme.spacing.md }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: theme.spacing.sm }}>
        {days.map((d, i) => (
          <Chip
            key={d.toISOString()}
            label={dayLabel(d)}
            active={i === dayIndex}
            onPress={() => setDayIndex(i)}
          />
        ))}
      </ScrollView>
      {points.isPending ? (
        <LoadingState />
      ) : points.isError ? (
        <ErrorState
          message={toAppError(points.error).userMessage}
          onRetry={() => points.refetch()}
        />
      ) : (
        <Trail
          points={points.data}
          placeName={(stop) => placeNameAt(stop, places.data ?? [])}
          empty="Aucune position enregistrée ce jour-là."
        />
      )}
    </View>
  );
}

function FriendTrail({ userId, name }: { userId: string; name: string }) {
  const theme = useTheme();
  // Tout le parcours visible : le serveur le limite au partage en cours.
  const [range] = useState(() => ({
    from: new Date(0).toISOString(),
    to: new Date(Date.now() + 7 * 86_400_000).toISOString(),
  }));
  const points = useLocationHistory(userId, range.from, range.to);

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: `Parcours de ${name}` }} />
      <View style={{ gap: theme.spacing.lg }}>
        {points.isPending ? (
          <LoadingState />
        ) : points.isError ? (
          <EmptyState
            icon="locationOff"
            title="Parcours indisponible"
            description={`${name} ne partage pas son parcours en ce moment.`}
          />
        ) : (
          <>
            <AppText color="textMuted">Depuis le début du partage en cours.</AppText>
            <Trail points={points.data} empty="Pas encore de déplacement enregistré." />
          </>
        )}
      </View>
    </Screen>
  );
}

/** Carte du parcours, résumé et liste des arrêts. */
function Trail({
  points,
  placeName,
  empty,
}: {
  points: HistoryPoint[];
  placeName?: (stop: { lat: number; lng: number }) => string | null;
  empty: string;
}) {
  const theme = useTheme();
  const map = useRef<AmigoMapHandle>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const stops = toStops(points);
  const bounds = trailBounds(points);
  const boundsKey = bounds?.join(',') ?? '';

  useEffect(() => {
    if (!bounds) return;
    const [west, south, east, north] = bounds;
    if (west === east && south === north) {
      map.current?.flyTo(south, west, 15);
    } else {
      map.current?.fitBounds(bounds);
    }
    // La clé suffit : les bornes ne changent qu'avec elle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundsKey]);

  if (points.length === 0) {
    return <EmptyState icon="history" title="Rien pour l’instant" description={empty} />;
  }

  const last = points[points.length - 1]!;
  return (
    <View style={{ gap: theme.spacing.md }}>
      <View style={{ height: 280, borderRadius: theme.radius.lg, overflow: 'hidden' }}>
        <AmigoMap
          ref={map}
          accessibilityLabel="Carte du parcours"
          fitPadding={MAP_PADDING}
          initialCenter={{ lat: last.lat, lng: last.lng }}
          lines={[
            { id: 'trail', coordinates: trailCoordinates(points), color: theme.colors.primary },
          ]}
          points={stops.map((stop, index) => ({
            id: String(stop.id),
            lat: stop.lat,
            lng: stop.lng,
            render: (selected) => <StopMarker index={index + 1} selected={selected} />,
          }))}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </View>
      <AppText color="textMuted">
        {`${stops.length} arrêt${stops.length > 1 ? 's' : ''} · ${formatDistance(trailDistance(points))} · de ${formatTime(points[0]!.arrivedAt)} à ${formatTime(last.leftAt)}`}
      </AppText>
      {stops.length > 0 ? (
        <Card>
          {stops.map((stop, index) => (
            <ListItem
              key={stop.id}
              title={`${index + 1}. ${placeName?.(stop) ?? 'Arrêt'}`}
              subtitle={`${formatTime(stop.arrivedAt)} – ${formatTime(stop.leftAt)} · ${formatStay(stop.durationMs)}`}
              onPress={() => {
                setSelectedId(String(stop.id));
                map.current?.flyTo(stop.lat, stop.lng, 15);
              }}
              accessibilityHint="Centre la carte sur cet arrêt"
            />
          ))}
        </Card>
      ) : null}
    </View>
  );
}

function StopMarker({ index, selected }: { index: number; selected: boolean }) {
  const theme = useTheme();
  const size = selected ? 32 : 26;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
        borderWidth: 2,
        borderColor: theme.colors.primary,
      }}>
      <AppText variant="caption" color={selected ? 'onPrimary' : 'primary'}>
        {String(index)}
      </AppText>
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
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
