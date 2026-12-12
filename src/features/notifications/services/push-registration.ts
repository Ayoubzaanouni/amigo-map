import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Affichage des notifications reçues pendant que l'app est ouverte.
 * Défini au chargement du module (importé par le layout racine).
 */
Notifications.setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
});

/** Identifiant du projet EAS, nécessaire pour obtenir un jeton Expo Push. */
export function getEasProjectId(): string | null {
  const fromConfig = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)
    ?.eas?.projectId;
  return fromConfig ?? process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? null;
}

export type PushRegistration =
  { status: 'registered'; token: string } | { status: 'denied' | 'unsupported' | 'not_configured' };

/**
 * Demande l'autorisation et renvoie le jeton Expo Push de l'appareil.
 * Sans projet EAS (projectId), les notifications restent disponibles dans
 * l'app (centre de notifications) mais aucun push n'est envoyé.
 */
export async function registerForPushNotifications(): Promise<PushRegistration> {
  if (!Device.isDevice) {
    return { status: 'unsupported' };
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Amigo',
      // Faux positif d'eslint-plugin-import : l'enum est réexportée via `export *`.
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.HIGH,
    });
    // Alertes SOS d'un proche : importance maximale (son, affichage plein écran).
    await Notifications.setNotificationChannelAsync('sos', {
      name: 'Alertes SOS',
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 500, 250, 500, 250, 500],
      bypassDnd: true,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) {
    return { status: 'denied' };
  }
  const projectId = getEasProjectId();
  if (!projectId) {
    return { status: 'not_configured' };
  }
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return { status: 'registered', token: data };
}
