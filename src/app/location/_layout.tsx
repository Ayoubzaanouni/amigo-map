import { Stack } from 'expo-router';

import { useTheme } from '@/theme';

export default function LocationLayout() {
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
      <Stack.Screen name="index" options={{ title: 'Ma localisation' }} />
      <Stack.Screen name="city" options={{ title: 'Ma ville' }} />
      <Stack.Screen name="address" options={{ title: 'Mon adresse précise' }} />
      <Stack.Screen name="share" options={{ title: 'Partager ma localisation' }} />
    </Stack>
  );
}
