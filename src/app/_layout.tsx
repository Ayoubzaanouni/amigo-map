import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { usePreferencesStore } from '@/store/preferences-store';
import { useStoreHydrated } from '@/store/use-store-hydrated';
import { AppThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const theme = useTheme();
  return (
    <>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}

/**
 * Layout racine : providers globaux. L'écran de démarrage reste affiché tant que
 * les préférences locales (thème) ne sont pas chargées.
 */
export default function RootLayout() {
  const preferencesReady = useStoreHydrated(usePreferencesStore);

  useEffect(() => {
    if (preferencesReady) {
      SplashScreen.hideAsync();
    }
  }, [preferencesReady]);

  if (!preferencesReady) {
    return null;
  }

  return (
    <AppThemeProvider>
      <RootNavigator />
    </AppThemeProvider>
  );
}
