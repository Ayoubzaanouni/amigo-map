import { Stack } from 'expo-router';

import { useTheme } from '@/theme';

export default function MessagesStackLayout() {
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
      <Stack.Screen
        name="new"
        options={{ title: 'Nouvelle conversation', presentation: 'modal' }}
      />
      <Stack.Screen name="[conversationId]/index" options={{ title: '' }} />
      <Stack.Screen name="[conversationId]/info" options={{ title: 'Informations' }} />
      <Stack.Screen
        name="[conversationId]/poll"
        options={{ title: 'Nouveau sondage', presentation: 'modal' }}
      />
    </Stack>
  );
}
