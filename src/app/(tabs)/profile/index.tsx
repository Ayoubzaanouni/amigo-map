import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  ErrorState,
  Icon,
  InlineMessage,
  ListItem,
  LoadingState,
  Screen,
  SectionHeader,
  SegmentedControl,
  type IconName,
  type SegmentedOption,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { UpdateCard } from '@/features/app-update';
import { getActionErrorMessage, useSessionStore, useSignOut } from '@/features/auth';
import { formatShareEnd, useActiveShares } from '@/features/live-location';
import { RETENTION_OPTIONS, useHistorySettings } from '@/features/location-history';
import { ProfileHeader, useMyProfile } from '@/features/profile';
import { formatStatusUntil, statusLabel, useMyStatus } from '@/features/status';
import { useTrips } from '@/features/trips';
import { usePreferencesStore, type ThemePreference } from '@/store/preferences-store';
import { useTheme } from '@/theme';

const THEME_OPTIONS: readonly SegmentedOption<ThemePreference>[] = [
  { value: 'system', label: 'Système' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

interface MenuRow {
  icon: IconName;
  title: string;
  subtitle?: string;
  href: Href;
}

/** Rubrique du menu : lignes cliquables avec icône, sous-titre et chevron. */
function MenuSection({ title, rows }: { title: string; rows: readonly MenuRow[] }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <SectionHeader title={title} />
      <Card>
        {rows.map((row) => (
          <ListItem
            key={row.title}
            title={row.title}
            subtitle={row.subtitle}
            leading={<Icon name={row.icon} size={22} color="primary" />}
            chevron
            onPress={() => router.push(row.href)}
          />
        ))}
      </Card>
    </View>
  );
}

/** Profil : un menu par rubriques, chaque fonction à un seul appui. */
export default function ProfileScreen() {
  const theme = useTheme();
  const profile = useMyProfile();
  const myStatus = useMyStatus();
  const history = useHistorySettings();
  const shares = useActiveShares();
  const trips = useTrips();
  const myTrip = trips.data?.find((t) => t.isMine);
  const email = useSessionStore((s) => s.session?.email);
  const themePreference = usePreferencesStore((s) => s.themePreference);
  const setThemePreference = usePreferencesStore((s) => s.setThemePreference);
  const signOut = useSignOut();
  const signOutError = getActionErrorMessage(signOut.error);
  const firstShare = shares.data?.[0];

  return (
    <Screen>
      <View style={{ gap: theme.spacing.lg }}>
        {profile.isPending ? (
          <LoadingState label="Chargement du profil…" />
        ) : profile.isError ? (
          <ErrorState
            message={toAppError(profile.error).userMessage}
            onRetry={() => profile.refetch()}
          />
        ) : (
          <ProfileHeader profile={profile.data} />
        )}

        <MenuSection
          title="Moi"
          rows={[
            { icon: 'edit', title: 'Modifier mon profil', href: '/profile/edit' },
            {
              icon: 'celebration',
              title: 'Mon statut',
              subtitle: myStatus.data
                ? `${statusLabel(myStatus.data)} · ${formatStatusUntil(myStatus.data.expiresAt)}`
                : 'Dites à vos amis si vous êtes dispo',
              href: '/status',
            },
            {
              icon: 'personAdd',
              title: 'Mes amis',
              subtitle: 'Ajouter, QR code',
              href: '/groups/friends',
            },
          ]}
        />

        <MenuSection
          title="Ma position"
          rows={[
            {
              icon: 'map',
              title: 'Ma ville et qui la voit',
              subtitle: 'Partagée uniquement avec votre accord',
              href: '/location',
            },
            {
              icon: 'liveLocation',
              title: 'Position en direct',
              subtitle: firstShare
                ? `En cours ${formatShareEnd(firstShare.expiresAt)}`
                : 'Partage temporaire, bulle',
              href: '/live-share',
            },
            {
              icon: 'place',
              title: 'Je rentre',
              subtitle: myTrip
                ? `En route vers ${myTrip.destinationLabel}`
                : 'Trajet suivi par vos proches',
              href: '/trip',
            },
            {
              icon: 'history',
              title: 'Historique',
              subtitle: history.data
                ? `Activé · ${RETENTION_OPTIONS.find((o) => o.value === history.data?.retentionDays)?.label ?? ''}`
                : 'Revoir mes déplacements',
              href: '/history',
            },
            {
              icon: 'pin',
              title: 'Mes lieux',
              subtitle: 'Alertes d’arrivée et de départ',
              href: '/places',
            },
          ]}
        />

        <MenuSection
          title="Sécurité"
          rows={[
            {
              icon: 'sos',
              title: 'Alerte SOS',
              subtitle: 'Prévenir mes contacts d’urgence',
              href: '/sos',
            },
            { icon: 'shield', title: 'Contacts d’urgence', href: '/safety' },
            {
              icon: 'checkIn',
              title: 'Check-ins',
              subtitle: 'Envoyés et reçus',
              href: '/check-ins',
            },
          ]}
        />

        <MenuSection
          title="Réglages"
          rows={[
            { icon: 'notifications', title: 'Notifications', href: '/profile/notifications' },
            {
              icon: 'lock',
              title: 'Données et confidentialité',
              subtitle:
                profile.data?.visibility === 'private'
                  ? 'Profil privé'
                  : 'Export, suppression du compte',
              href: '/profile/privacy',
            },
            { icon: 'cancel', title: 'Personnes bloquées', href: '/profile/blocked' },
          ]}
        />

        <View style={{ gap: theme.spacing.sm }}>
          <SectionHeader title="Apparence" />
          <SegmentedControl
            accessibilityLabel="Thème de l'application"
            options={THEME_OPTIONS}
            value={themePreference}
            onChange={setThemePreference}
          />
        </View>

        <UpdateCard />

        <Card>
          {email ? <AppText color="textMuted">{email}</AppText> : null}
          {signOutError ? <InlineMessage tone="error" message={signOutError} /> : null}
          <Button
            variant="secondary"
            icon="logout"
            label="Se déconnecter"
            loading={signOut.isPending}
            onPress={() => signOut.mutate()}
          />
        </Card>
      </View>
    </Screen>
  );
}
