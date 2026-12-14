import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  Avatar,
  Card,
  Icon,
  InlineMessage,
  ListItem,
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { getActionErrorMessage } from '@/features/auth';
import { useOpenConversation } from '@/features/chat';
import { useRequestCheckIn } from '@/features/check-ins';
import { activeReceivedAlerts, useSosAlerts } from '@/features/safety';
import { formatStatusUntil, statusLabel, useMyStatus, useStatuses } from '@/features/status';
import { isLate, useTrips } from '@/features/trips';
import { useMyGroups } from '@/features/groups';
import { useHistorySettings } from '@/features/location-history';
import {
  formatRadius,
  formatShareEnd,
  isStale,
  useActiveShares,
  describeBattery,
  useLivePositions,
  useTrackingSync,
} from '@/features/live-location';
import {
  boundsOf,
  framingKey,
  filterLocations,
  formatElapsed,
  formatPlace,
  markerColors,
  PlaceSearch,
  useMyLocation,
  useVisibleLocations,
  type VisibleLocation,
} from '@/features/locations';
import {
  AmigoMap,
  FriendCard,
  MapFab,
  MapPill,
  FriendMarker,
  GroupFilter,
  QuickActionsSheet,
  type AmigoMapHandle,
  type MapArea,
} from '@/features/map';
import { NotificationBell } from '@/features/notifications';
import { usePreferencesStore } from '@/store/preferences-store';
import { bottomTabInset, useTheme } from '@/theme';

type SearchMode = 'friend' | 'city';

export default function MapScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ groupId?: string; focusLat?: string; focusLng?: string }>();
  const [groupId, setGroupId] = useState<string | null>(params.groupId ?? null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [searchMode, setSearchMode] = useState<SearchMode>('friend');
  const [friendQuery, setFriendQuery] = useState('');
  const map = useRef<AmigoMapHandle>(null);

  const groups = useMyGroups();
  const dismissedHints = usePreferencesStore((s) => s.dismissedHints);
  const dismissHint = usePreferencesStore((s) => s.dismissHint);
  const myLocation = useMyLocation();
  const locations = useVisibleLocations(groupId);
  const live = useLivePositions();
  const requestCheckIn = useRequestCheckIn();
  const openChat = useOpenConversation();
  const sosAlerts = useSosAlerts();
  const sosReceived = activeReceivedAlerts(sosAlerts.data ?? []);
  const shares = useActiveShares();
  const statuses = useStatuses();
  const myStatus = useMyStatus();
  const trips = useTrips();
  const myTrip = trips.data?.find((t) => t.isMine);
  const followedTrips = (trips.data ?? []).filter((t) => !t.isMine);
  const statusByUser = useMemo(
    () => new Map((statuses.data ?? []).map((s) => [s.userId, s])),
    [statuses.data],
  );
  const firstStatus = statuses.data?.[0];
  // Reprend / arrête le suivi GPS selon mes partages actifs.
  const historySettings = useHistorySettings();
  useTrackingSync(historySettings.isSuccess ? historySettings.data !== null : undefined);

  // Arrivée depuis « Carte du groupe » : applique le filtre demandé (ajustement
  // d'état pendant le rendu, recommandé par React plutôt qu'un effet).
  const [lastGroupParam, setLastGroupParam] = useState(params.groupId);
  if (params.groupId !== lastGroupParam) {
    setLastGroupParam(params.groupId);
    if (params.groupId) {
      setGroupId(params.groupId);
    }
  }

  const groupColors = useMemo(
    () => Object.fromEntries((groups.data ?? []).map((g) => [g.id, g.color])),
    [groups.data],
  );
  const groupNames = useMemo(
    () => Object.fromEntries((groups.data ?? []).map((g) => [g.id, g.name])),
    [groups.data],
  );
  const liveByUser = useMemo(
    () => new Map((live.data ?? []).map((p) => [p.userId, p])),
    [live.data],
  );
  const visible = useMemo<VisibleLocation[]>(() => {
    const base = locations.data ?? [];
    // Personnes visibles uniquement grâce à un partage en direct (sans accès à leur ville).
    const liveOnly: VisibleLocation[] = groupId
      ? []
      : (live.data ?? [])
          .filter((p) => !base.some((l) => l.userId === p.userId))
          .map((p) => ({
            userId: p.userId,
            username: p.username,
            displayName: p.displayName,
            avatarUrl: p.avatarUrl,
            isMe: false,
            precision: p.bubbleRadiusM ? 'city' : 'precise',
            city: p.bubbleRadiusM ? 'Position approximative (bulle)' : 'Position en direct',
            region: null,
            country: '',
            countryCode: null,
            lat: p.lat,
            lng: p.lng,
            addressLine: null,
            updatedAt: p.recordedAt,
            sharedGroupIds: [],
          }));
    return [...base, ...liveOnly];
  }, [locations.data, live.data, groupId]);
  const selected = visible.find((l) => l.userId === selectedId) ?? null;
  const selectedLive = selectedId ? liveByUser.get(selectedId) : undefined;
  const others = visible.filter((l) => !l.isMe);

  // Centrage demandé par un autre écran (ex. lieu d'une sortie).
  useEffect(() => {
    const lat = Number(params.focusLat);
    const lng = Number(params.focusLng);
    if (params.focusLat && params.focusLng && Number.isFinite(lat) && Number.isFinite(lng)) {
      map.current?.flyTo(lat, lng, 15);
    }
  }, [params.focusLat, params.focusLng]);

  // Cadre la carte quand le filtre ou les personnes visibles changent, mais
  // pas à chaque déplacement d'un ami en direct (sinon la carte « saute »).
  const visibleRef = useRef(visible);
  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);
  const framing = framingKey(groupId, visible);
  useEffect(() => {
    const bounds = boundsOf(visibleRef.current);
    if (bounds) {
      map.current?.fitBounds(bounds);
    }
  }, [framing]);

  const points = visible.map((l) => {
    const lp = liveByUser.get(l.userId);
    return {
      id: l.userId,
      lat: lp?.lat ?? l.lat,
      lng: lp?.lng ?? l.lng,
      render: (isSelected: boolean) => (
        <FriendMarker
          live={Boolean(lp)}
          approximate={Boolean(lp?.bubbleRadiusM)}
          name={l.displayName}
          avatarUrl={l.avatarUrl}
          colors={
            l.isMe
              ? [theme.colors.text]
              : markerColors(l.sharedGroupIds, groupColors, theme.colors.primary)
          }
          precise={l.precision === 'precise'}
          selected={isSelected}
          statusEmoji={statusByUser.get(l.userId)?.emoji}
        />
      ),
    };
  });

  const formatClock = (iso: string) =>
    new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  // Bulles : zones approximatives des amis qui en ont activé une.
  const areas = useMemo<MapArea[]>(
    () =>
      (live.data ?? [])
        .filter((p) => p.bubbleRadiusM !== null)
        .map((p) => ({
          id: p.userId,
          lat: p.lat,
          lng: p.lng,
          radiusM: p.bubbleRadiusM!,
          color: theme.colors.primary,
        })),
    [live.data, theme.colors.primary],
  );

  const focus = (userId: string, lat: number, lng: number) => {
    setSelectedId(userId);
    setSearchOpen(false);
    map.current?.flyTo(lat, lng, 11);
  };

  return (
    <View style={styles.root}>
      <AmigoMap
        ref={map}
        points={points}
        areas={areas}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />

      <SafeAreaView edges={['top']} style={styles.top} pointerEvents="box-none">
        <View style={{ paddingHorizontal: theme.spacing.lg, gap: theme.spacing.sm }}>
          <Pressable
            accessibilityRole="search"
            accessibilityLabel="Rechercher un ami ou une ville"
            onPress={() => setSearchOpen((v) => !v)}
            style={[
              styles.searchBar,
              {
                backgroundColor: theme.colors.surface,
                borderRadius: theme.radius.full,
                borderColor: theme.colors.border,
              },
            ]}>
            <Icon name="search" size={18} color="textMuted" />
            <AppText color="textMuted" style={{ flex: 1 }}>
              Rechercher un ami ou une ville
            </AppText>
            <NotificationBell />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ma localisation et mes partages"
              hitSlop={10}
              onPress={() => router.push('/location')}>
              <Icon name="settings" size={20} color="primary" />
            </Pressable>
          </Pressable>
        </View>
        {(groups.data?.length ?? 0) > 0 ? (
          <View style={{ marginTop: theme.spacing.sm }}>
            <GroupFilter
              groups={groups.data ?? []}
              selectedId={groupId}
              onChange={(id) => {
                setGroupId(id);
                setSelectedId(null);
              }}
            />
          </View>
        ) : null}

        {searchOpen ? (
          <Card
            style={{
              marginHorizontal: theme.spacing.lg,
              marginTop: theme.spacing.sm,
              maxHeight: 420,
            }}>
            <SegmentedControl
              accessibilityLabel="Type de recherche"
              options={[
                { value: 'friend', label: 'Un ami' },
                { value: 'city', label: 'Une ville' },
              ]}
              value={searchMode}
              onChange={setSearchMode}
            />
            <ScrollView keyboardShouldPersistTaps="handled">
              {searchMode === 'friend' ? (
                <View style={{ gap: theme.spacing.sm }}>
                  <TextField
                    label="Nom, pseudo ou ville"
                    value={friendQuery}
                    onChangeText={setFriendQuery}
                    autoFocus
                  />
                  {filterLocations(others, friendQuery).map((l) => (
                    <ListItem
                      key={l.userId}
                      title={l.displayName}
                      subtitle={formatPlace(l)}
                      leading={<Avatar name={l.displayName} uri={l.avatarUrl} size={36} />}
                      onPress={() => focus(l.userId, l.lat, l.lng)}
                    />
                  ))}
                </View>
              ) : (
                <PlaceSearch
                  kind="city"
                  label="Ville"
                  placeholder="Barcelone"
                  onSelect={(place) => {
                    setSearchOpen(false);
                    map.current?.flyTo(place.lat, place.lng, 10);
                  }}
                />
              )}
            </ScrollView>
          </Card>
        ) : null}
      </SafeAreaView>

      <View
        style={[
          styles.bottom,
          {
            padding: theme.spacing.lg,
            paddingBottom: theme.spacing.lg + bottomTabInset,
            gap: theme.spacing.sm,
          },
        ]}
        pointerEvents="box-none">
        {locations.isError ? (
          <InlineMessage tone="error" message={toAppError(locations.error).userMessage} />
        ) : null}
        {!selected ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: theme.spacing.sm }}>
            <View style={{ flex: 1, gap: theme.spacing.xs }}>
              {sosReceived.length > 0 ? (
                <MapPill
                  icon="sos"
                  iconColor="danger"
                  label={`${sosReceived[0]!.displayName} a besoin d’aide`}
                  onPress={() => router.push('/sos-alerts')}
                />
              ) : null}
              {(shares.data ?? []).length > 0 ? (
                <MapPill
                  icon="liveLocation"
                  iconColor="success"
                  label={`En direct ${formatShareEnd(shares.data?.[0]?.expiresAt ?? null)}`}
                  onPress={() => router.push('/live-share')}
                />
              ) : null}
              {myTrip ? (
                <MapPill
                  icon="place"
                  iconColor="success"
                  label={`En route vers ${myTrip.destinationLabel}`}
                  onPress={() => router.push('/trip')}
                />
              ) : null}
              {followedTrips.map((trip) => (
                <MapPill
                  key={trip.id}
                  icon="place"
                  iconColor={isLate(trip) ? 'danger' : 'primary'}
                  label={`${trip.displayName} rentre${isLate(trip) ? ' · en retard' : ''}`}
                  onPress={() => router.push('/trip')}
                />
              ))}
              {firstStatus ? (
                <MapPill
                  icon="celebration"
                  label={
                    (statuses.data ?? []).length > 1
                      ? `${firstStatus.emoji} ${firstStatus.displayName} et ${(statuses.data ?? []).length - 1} autre${(statuses.data ?? []).length > 2 ? 's' : ''} ont un statut`
                      : `${firstStatus.displayName} : ${statusLabel(firstStatus)}`
                  }
                  onPress={() => router.push('/status')}
                />
              ) : null}
              {myLocation.data === null ? (
                <MapPill
                  icon="location"
                  label="Indiquez votre ville"
                  onPress={() => router.push('/location/city')}
                />
              ) : null}
              {!locations.isPending &&
              others.length === 0 &&
              myLocation.data &&
              !dismissedHints.includes('map-empty') ? (
                <MapPill
                  icon="info"
                  label={
                    groupId
                      ? 'Personne de ce groupe ne vous partage sa ville'
                      : 'Aucun ami ne vous partage encore sa ville'
                  }
                  onPress={() => router.push('/location')}
                  onClose={() => dismissHint('map-empty')}
                />
              ) : null}
            </View>
            <View style={{ gap: theme.spacing.sm }}>
              <MapFab icon="sos" label="Alerte SOS" danger onPress={() => router.push('/sos')} />
              <MapFab
                icon="add"
                label="Actions : trajet, partage, check-in, statut, sortie…"
                primary
                onPress={() => setActionsOpen(true)}
              />
            </View>
          </View>
        ) : null}
        {selected ? (
          <FriendCard
            location={selected}
            groupNames={selected.sharedGroupIds
              .map((id) => groupNames[id])
              .filter((n): n is string => Boolean(n))}
            onClose={() => {
              setSelectedId(null);
              requestCheckIn.reset();
            }}
            onRequestCheckIn={() => requestCheckIn.mutate(selected.userId)}
            onMessage={() => openChat.mutate({ userId: selected.userId })}
            onShowTrail={
              selectedLive?.trailVisible
                ? () =>
                    router.push({
                      pathname: '/history',
                      params: { userId: selected.userId, name: selected.displayName },
                    })
                : undefined
            }
            status={(() => {
              const s = statusByUser.get(selected.userId);
              return s ? `${statusLabel(s)} · ${formatStatusUntil(s.expiresAt)}` : null;
            })()}
            requestCheckInState={{
              pending: requestCheckIn.isPending,
              done: requestCheckIn.isSuccess && requestCheckIn.variables === selected.userId,
              error: getActionErrorMessage(requestCheckIn.error),
            }}
            battery={
              selectedLive
                ? describeBattery(selectedLive.batteryLevel, selectedLive.batteryCharging)
                : null
            }
            liveInfo={
              selectedLive?.bubbleRadiusM
                ? `Zone de ${formatRadius(selectedLive.bubbleRadiusM)}${selectedLive.bubbleExpiresAt ? ` (jusqu’à ${formatClock(selectedLive.bubbleExpiresAt)})` : ''} · mise à jour ${formatElapsed(selectedLive.recordedAt)}`
                : selectedLive
                  ? `Position en direct · mise à jour ${formatElapsed(selectedLive.recordedAt)}${isStale(selectedLive.recordedAt) ? ' (ancienne)' : ''} · ${formatShareEnd(selectedLive.expiresAt)}`
                  : null
            }
          />
        ) : null}
      </View>
      <QuickActionsSheet
        visible={actionsOpen}
        onClose={() => setActionsOpen(false)}
        sharing={(shares.data ?? []).length > 0}
        onTrip={Boolean(myTrip)}
        hasStatus={Boolean(myStatus.data)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    minHeight: 48,
    borderWidth: 1,
  },
});
