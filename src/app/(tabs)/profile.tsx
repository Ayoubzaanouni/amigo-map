import Constants from 'expo-constants';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  InlineMessage,
  Screen,
  SegmentedControl,
  type SegmentedOption,
} from '@/components/ui';
import { getActionErrorMessage, useSessionStore, useSignOut } from '@/features/auth';
import { usePreferencesStore, type ThemePreference } from '@/store/preferences-store';
import { useTheme } from '@/theme';

const THEME_OPTIONS: readonly SegmentedOption<ThemePreference>[] = [
  { value: 'system', label: 'Système' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

export default function ProfileScreen() {
  const theme = useTheme();
  const email = useSessionStore((s) => s.session?.email);
  const themePreference = usePreferencesStore((s) => s.themePreference);
  const setThemePreference = usePreferencesStore((s) => s.setThemePreference);
  const signOut = useSignOut();
  const signOutError = getActionErrorMessage(signOut.error);

  return (
    <Screen title="Profil">
      <View style={{ gap: theme.spacing.lg }}>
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
          <AppText variant="heading">Apparence</AppText>
          <SegmentedControl
            accessibilityLabel="Thème de l'application"
            options={THEME_OPTIONS}
            value={themePreference}
            onChange={setThemePreference}
          />
        </Card>
        <AppText variant="caption" color="textMuted" align="center">
          Amigo v{Constants.expoConfig?.version ?? '—'}
        </AppText>
      </View>
    </Screen>
  );
}
