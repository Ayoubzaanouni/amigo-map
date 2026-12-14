import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  ErrorState,
  InlineMessage,
  ListItem,
  LoadingState,
  Screen,
  SectionHeader,
  SegmentedControl,
  type SegmentedOption,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { UpdateCard } from '@/features/app-update';
import { getActionErrorMessage, useSessionStore, useSignOut } from '@/features/auth';
import { formatShareEnd, useActiveShares } from '@/features/live-location';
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
  emoji: string;
  title: string;
  subtitle?: string;
  href: Href;
}

/** Rubrique du menu : lignes cliquables avec emoji, sous-titre et chevron. */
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
            leading={<AppText style={{ fontSize: 22, lineHeight: 28 }}>{row.emoji}</AppText>}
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
            { emoji: '✏️', title: 'Modifier mon profil', href: '/profile/edit' },
            {
              emoji: '🍻',
              title: 'Mon statut',
              subtitle: myStatus.data
                ? `${statusLabel(myStatus.data)} · ${formatStatusUntil(myStatus.data.expiresAt)}`
                : 'Dites à vos amis si vous êtes dispo',
              href: '/status',
            },
            {
              emoji: '🤝',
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
              emoji: '🗺️',
              title: 'Ma ville et qui la voit',
              subtitle: 'Jamais partagée sans votre accord',
              href: '/location',
            },
            {
              emoji: '📍',
              title: 'Position en direct',
              subtitle: firstShare
                ? `En cours ${formatShareEnd(firstShare.expiresAt)}`
                : 'Partage temporaire, bulle',
              href: '/live-share',
            },
            {
              emoji: '🏠',
              title: 'Je rentre',
              subtitle: myTrip
                ? `En route vers ${myTrip.destinationLabel}`
                : 'Trajet suivi par vos proches',
              href: '/trip',
            },
            {
              emoji: '📌',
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
              emoji: '🆘',
              title: 'Alerte SOS',
              subtitle: 'Prévenir mes contacts d’urgence',
              href: '/sos',
            },
            { emoji: '🛡️', title: 'Contacts d’urgence', href: '/safety' },
            { emoji: '✅', title: 'Check-ins', subtitle: 'Envoyés et reçus', href: '/check-ins' },
          ]}
        />

        <MenuSection
          title="Réglages"
          rows={[
            { emoji: '🔔', title: 'Notifications', href: '/profile/notifications' },
            {
              emoji: '🔒',
              title: 'Données et confidentialité',
              subtitle:
                profile.data?.visibility === 'private'
                  ? 'Profil privé'
                  : 'Export, suppression du compte',
              href: '/profile/privacy',
            },
            { emoji: '🚫', title: 'Personnes bloquées', href: '/profile/blocked' },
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
