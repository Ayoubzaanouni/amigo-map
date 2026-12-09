import { Stack } from 'expo-router';

/**
 * Layout racine. Les providers (thème, données serveur, session) et la garde
 * d'authentification sont ajoutés dans les PR suivantes de la phase 1.
 */
export default function RootLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
