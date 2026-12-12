import { Stack } from 'expo-router';

import { useTheme } from '@/theme';

export default function EventsStackLayout() {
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
      <Stack.Screen name="new" options={{ title: 'Proposer une sortie', presentation: 'modal' }} />
      <Stack.Screen name="[eventId]/index" options={{ title: 'Sortie' }} />
      <Stack.Screen name="[eventId]/edit" options={{ title: 'Modifier la sortie' }} />
      <Stack.Screen name="[eventId]/invite" options={{ title: 'Inviter' }} />
      <Stack.Screen name="[eventId]/expenses/index" options={{ title: 'Dépenses partagées' }} />
      <Stack.Screen name="[eventId]/items" options={{ title: 'Qui ramène quoi ?' }} />
      <Stack.Screen
        name="[eventId]/expenses/new"
        options={{ title: 'Nouvelle dépense', presentation: 'modal' }}
      />
      <Stack.Screen name="[eventId]/expenses/[expenseId]" options={{ title: 'Dépense' }} />
    </Stack>
  );
}
