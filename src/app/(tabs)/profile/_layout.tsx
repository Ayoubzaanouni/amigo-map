import { Stack } from 'expo-router';

import { useTheme } from '@/theme';

export default function ProfileStackLayout() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        headerStyle: { backgroundColor: theme.colors.background },
        headerTintColor: theme.colors.primary,
        headerTitleStyle: { color: theme.colors.text },
      }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="edit" options={{ title: 'Modifier le profil' }} />
      <Stack.Screen name="privacy" options={{ title: 'Données et confidentialité' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Stack.Screen name="blocked" options={{ title: 'Utilisateurs bloqués' }} />
    </Stack>
  );
}
