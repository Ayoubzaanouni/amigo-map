import { Link } from 'expo-router';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  ErrorState,
  Icon,
  InlineMessage,
  LoadingState,
  Screen,
  SegmentedControl,
  type SegmentedOption,
} from '@/components/ui';
import { UpdateCard } from '@/features/app-update';
import { getActionErrorMessage, useSessionStore, useSignOut } from '@/features/auth';
import { ProfileHeader, useMyProfile } from '@/features/profile';
import { formatStatusUntil, statusLabel, useMyStatus } from '@/features/status';
import { toAppError } from '@/errors';
import { usePreferencesStore, type ThemePreference } from '@/store/preferences-store';
import { useTheme } from '@/theme';

const THEME_OPTIONS: readonly SegmentedOption<ThemePreference>[] = [
  { value: 'system', label: 'Système' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

export default function ProfileScreen() {
  const theme = useTheme();
  const profile = useMyProfile();
  const myStatus = useMyStatus();
  const email = useSessionStore((s) => s.session?.email);
  const themePreference = usePreferencesStore((s) => s.themePreference);
  const setThemePreference = usePreferencesStore((s) => s.setThemePreference);
  const signOut = useSignOut();
  const signOutError = getActionErrorMessage(signOut.error);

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
          <>
            <ProfileHeader profile={profile.data} />
            <Link href="/profile/edit" asChild>
              <Button variant="secondary" icon="edit" label="Modifier le profil" />
            </Link>
            <Card>
              <AppText variant="heading">Statut</AppText>
              <AppText color={myStatus.data ? 'text' : 'textMuted'}>
                {myStatus.data
                  ? `${statusLabel(myStatus.data)} · ${formatStatusUntil(myStatus.data.expiresAt)}`
                  : 'Dites à vos amis si vous êtes dispo : « 🍻 Dispo pour un verre », « 😴 Ne pas déranger »…'}
              </AppText>
              <Link href="/status" asChild>
                <Button
                  variant="ghost"
                  icon="celebration"
                  label={myStatus.data ? 'Changer mon statut' : 'Publier un statut'}
                />
              </Link>
            </Card>
            <Card>
              <AppText variant="heading">Confidentialité</AppText>
              <View style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'center' }}>
                <Icon name={profile.data.visibility === 'private' ? 'lock' : 'eye'} size={18} />
                <AppText style={{ flex: 1 }}>
                  {profile.data.visibility === 'private'
                    ? 'Profil privé : seules vos relations voient votre profil complet.'
                    : 'Profil public : tout utilisateur connecté voit votre profil.'}
                </AppText>
              </View>
              <AppText variant="caption" color="textMuted">
                Votre localisation n’est jamais partagée sans votre autorisation explicite.
              </AppText>
              <Link href="/profile/privacy" asChild>
                <Button variant="ghost" label="Données et confidentialité" icon="lock" />
              </Link>
            </Card>
          </>
        )}

        <Card>
          <AppText variant="heading">Compte</AppText>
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

        <Card>
          <AppText variant="heading">Sécurité</AppText>
          <AppText color="textMuted">
            Contacts prévenus en cas d’alerte SOS, et check-ins récents.
          </AppText>
          <Link href="/safety" asChild>
            <Button variant="secondary" icon="shield" label="Contacts d’urgence" />
          </Link>
          <Link href="/places" asChild>
            <Button variant="ghost" icon="place" label="Mes lieux (alertes d’arrivée)" />
          </Link>
          <Link href="/check-ins" asChild>
            <Button variant="ghost" icon="checkIn" label="Mes check-ins" />
          </Link>
        </Card>

        <Card>
          <AppText variant="heading">Notifications</AppText>
          <Link href="/profile/notifications" asChild>
            <Button variant="secondary" icon="notifications" label="Choisir mes notifications" />
          </Link>
        </Card>

        <Card>
          <AppText variant="heading">Apparence</AppText>
          <SegmentedControl
            accessibilityLabel="Thème de l'application"
            options={THEME_OPTIONS}
            value={themePreference}
            onChange={setThemePreference}
          />
        </Card>

        <UpdateCard />
      </View>
    </Screen>
  );
}
