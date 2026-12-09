import Constants from 'expo-constants';
import { View } from 'react-native';

import { AppText, Card, Screen, SegmentedControl, type SegmentedOption } from '@/components/ui';
import { usePreferencesStore, type ThemePreference } from '@/store/preferences-store';
import { useTheme } from '@/theme';

const THEME_OPTIONS: readonly SegmentedOption<ThemePreference>[] = [
  { value: 'system', label: 'Système' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

export default function ProfileScreen() {
  const theme = useTheme();
  const themePreference = usePreferencesStore((s) => s.themePreference);
  const setThemePreference = usePreferencesStore((s) => s.setThemePreference);

  return (
    <Screen title="Profil">
      <View style={{ gap: theme.spacing.lg }}>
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
