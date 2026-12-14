import { QueryClientProvider } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { ErrorState, Screen } from '@/components/ui';
import { UpdatePrompt } from '@/features/app-update';
import { useAuthListener, useSessionStore } from '@/features/auth';
// Définit la tâche de localisation en arrière-plan au démarrage (obligatoire).
import '@/features/live-location/services/location-tracking';
import '@/features/saved-places/services/geofencing';
import { usePendingInviteStore } from '@/features/invites';
import { usePushNotificationsSetup } from '@/features/notifications';
import { envResult } from '@/lib/env';
import { createQueryClient, registerAppFocusManager } from '@/lib/query-client';
import { usePreferencesStore } from '@/store/preferences-store';
import { useStoreHydrated } from '@/store/use-store-hydrated';
import { AppThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

/**
 * Navigation racine protégée par la session :
 * - connecté : onglets de l'application ;
 * - déconnecté : écrans d'authentification ;
 * - toujours accessibles : cibles des liens reçus par e-mail.
 */
function RootNavigator() {
  const theme = useTheme();
  useAuthListener();
  usePushNotificationsSetup();
  const status = useSessionStore((s) => s.status);

  useEffect(() => {
    if (status !== 'loading') {
      SplashScreen.hideAsync();
    }
  }, [status]);

  // Invitation ouverte avant la connexion : on la rouvre dès que l'utilisateur est connecté.
  const pendingInvite = usePendingInviteStore((s) => s.token);
  const clearPendingInvite = usePendingInviteStore((s) => s.setToken);
  useEffect(() => {
    if (status === 'signedIn' && pendingInvite) {
      clearPendingInvite(null);
      router.push({ pathname: '/invite/[token]', params: { token: pendingInvite } });
    }
  }, [status, pendingInvite, clearPendingInvite]);

  if (status === 'loading') {
    return null;
  }

  return (
    <>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={status === 'signedIn'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="location" />
          <Stack.Screen name="live-share" options={{ headerShown: true, presentation: 'modal' }} />
          <Stack.Screen name="notifications" options={{ headerShown: true }} />
          <Stack.Screen name="scan" options={{ headerShown: true, presentation: 'modal' }} />
          <Stack.Screen name="check-in" options={{ headerShown: true, presentation: 'modal' }} />
          <Stack.Screen name="check-ins" options={{ headerShown: true }} />
          <Stack.Screen name="sos" options={{ headerShown: true, presentation: 'modal' }} />
          <Stack.Screen name="sos-alerts" options={{ headerShown: true }} />
          <Stack.Screen name="safety" options={{ headerShown: true }} />
          <Stack.Screen name="places" options={{ headerShown: true }} />
          <Stack.Screen name="place-edit" options={{ headerShown: true, presentation: 'modal' }} />
          <Stack.Screen name="status" options={{ headerShown: true }} />
          <Stack.Screen name="trip" options={{ headerShown: true }} />
          <Stack.Screen name="history" options={{ headerShown: true }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="reset-password" />
        <Stack.Screen name="invite/[token]" />
      </Stack>
    </>
  );
}

function ConfigurationError({ message }: { message: string }) {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);
  return (
    <Screen scroll={false} edges={['top', 'bottom']}>
      <ErrorState message={`Configuration manquante. ${message}`} />
    </Screen>
  );
}

export default function RootLayout() {
  const preferencesReady = useStoreHydrated(usePreferencesStore);
  const [queryClient] = useState(createQueryClient);

  useEffect(() => registerAppFocusManager(), []);

  if (!preferencesReady) {
    return null;
  }

  return (
    <AppThemeProvider>
      {envResult.ok ? (
        <QueryClientProvider client={queryClient}>
          <RootNavigator />
          <UpdatePrompt />
        </QueryClientProvider>
      ) : (
        <ConfigurationError message={envResult.error} />
      )}
    </AppThemeProvider>
  );
}
