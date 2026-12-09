import { Stack } from 'expo-router';

import { useTheme } from '@/theme';

export default function GroupsStackLayout() {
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
      <Stack.Screen name="new" options={{ title: 'Nouveau groupe', presentation: 'modal' }} />
      <Stack.Screen name="friends" options={{ title: 'Mes amis' }} />
      <Stack.Screen name="[groupId]/index" options={{ title: '' }} />
      <Stack.Screen name="[groupId]/edit" options={{ title: 'Modifier le groupe' }} />
      <Stack.Screen name="[groupId]/invite" options={{ title: 'Inviter' }} />
    </Stack>
  );
}
