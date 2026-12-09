import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  Avatar,
  Button,
  Card,
  Icon,
  InlineMessage,
  ListItem,
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { useMyGroups } from '@/features/groups';
import {
  boundsOf,
  filterLocations,
  formatPlace,
  markerColors,
  PlaceSearch,
  useMyLocation,
  useVisibleLocations,
} from '@/features/locations';
import {
  AmigoMap,
  FriendCard,
  FriendMarker,
  GroupFilter,
  type AmigoMapHandle,
} from '@/features/map';
import { bottomTabInset, useTheme } from '@/theme';

type SearchMode = 'friend' | 'city';

export default function MapScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ groupId?: string }>();
  const [groupId, setGroupId] = useState<string | null>(params.groupId ?? null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMode, setSearchMode] = useState<SearchMode>('friend');
  const [friendQuery, setFriendQuery] = useState('');
  const map = useRef<AmigoMapHandle>(null);

  const groups = useMyGroups();
  const myLocation = useMyLocation();
  const locations = useVisibleLocations(groupId);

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
  const visible = useMemo(() => locations.data ?? [], [locations.data]);
  const selected = visible.find((l) => l.userId === selectedId) ?? null;
  const others = visible.filter((l) => !l.isMe);

  // Cadre la carte sur les personnes visibles à chaque changement de filtre.
  useEffect(() => {
    const bounds = boundsOf(visible);
    if (bounds) {
      map.current?.fitBounds(bounds);
    }
  }, [visible]);

  const points = visible.map((l) => ({
    id: l.userId,
    lat: l.lat,
    lng: l.lng,
    render: (isSelected: boolean) => (
      <FriendMarker
        name={l.displayName}
        avatarUrl={l.avatarUrl}
        colors={
          l.isMe
            ? [theme.colors.text]
            : markerColors(l.sharedGroupIds, groupColors, theme.colors.primary)
        }
        precise={l.precision === 'precise'}
        selected={isSelected}
      />
    ),
  }));

  const focus = (userId: string, lat: number, lng: number) => {
    setSelectedId(userId);
    setSearchOpen(false);
    map.current?.flyTo(lat, lng, 11);
  };

  return (
    <View style={styles.root}>
      <AmigoMap ref={map} points={points} selectedId={selectedId} onSelect={setSelectedId} />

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
        {myLocation.data === null ? (
          <Card>
            <AppText variant="bodyStrong">Indiquez votre ville</AppText>
            <AppText color="textMuted">
              Vos amis ne verront votre ville que si vous les y autorisez explicitement.
            </AppText>
            <Button
              icon="location"
              label="Définir ma ville"
              onPress={() => router.push('/location/city')}
            />
          </Card>
        ) : null}
        {selected ? (
          <FriendCard
            location={selected}
            groupNames={selected.sharedGroupIds
              .map((id) => groupNames[id])
              .filter((n): n is string => Boolean(n))}
            onClose={() => setSelectedId(null)}
          />
        ) : !locations.isPending && others.length === 0 && myLocation.data ? (
          <Card>
            <AppText variant="bodyStrong">
              Personne à afficher {groupId ? 'dans ce groupe' : ''}
            </AppText>
            <AppText color="textMuted">
              Vos amis apparaissent ici lorsqu’ils partagent leur localisation avec vous. Partagez
              la vôtre depuis « Ma localisation ».
            </AppText>
          </Card>
        ) : null}
      </View>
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
