import type { ConfigContext, ExpoConfig } from 'expo/config';

import packageJson from './package.json';

/**
 * Configuration Expo dynamique.
 *
 * L'environnement est choisi par la variable APP_ENV :
 *  - development (défaut) : identifiants suffixés `.dev`, nom « Amigo Dev »,
 *    installable à côté de la version de production sur le même téléphone.
 *  - production : identifiants définitifs publiés sur les stores.
 *
 * Les valeurs publiques (URL Supabase, clé anon…) sont lues dans `src/lib/env.ts`
 * via les variables `EXPO_PUBLIC_*`. Aucune clé secrète ne doit apparaître ici.
 */
type AppEnv = 'development' | 'production';

const APP_ENV: AppEnv = process.env.APP_ENV === 'production' ? 'production' : 'development';
const IS_PROD = APP_ENV === 'production';

const BUNDLE_ID = IS_PROD ? 'com.amigomap.app' : 'com.amigomap.app.dev';

/** Numéro de build dérivé de la version : 1.1.0 → 10100 (toujours croissant). */
const [MAJOR = 0, MINOR = 0, PATCH = 0] = packageJson.version.split('.').map(Number);
const BUILD_NUMBER = MAJOR * 10000 + MINOR * 100 + PATCH;

/**
 * Connexion Google : le plugin natif n'est ajouté que si le schéma d'URL iOS
 * (« com.googleusercontent.apps.… », fourni par la console Google Cloud) est
 * configuré. Sans lui, l'app se compile et le bouton Google est masqué.
 */
const GOOGLE_IOS_URL_SCHEME = process.env.GOOGLE_IOS_URL_SCHEME;
const googleSignInPlugin: [string, { iosUrlScheme: string }][] = GOOGLE_IOS_URL_SCHEME
  ? [['@react-native-google-signin/google-signin', { iosUrlScheme: GOOGLE_IOS_URL_SCHEME }]]
  : [];

/**
 * Firebase (notifications push Android) : chemin du fichier google-services.json,
 * écrit par la CI depuis un secret ou fourni par EAS (variable de type fichier).
 * Sans lui, l'app se compile mais ne reçoit aucun push Android.
 */
const GOOGLE_SERVICES_JSON = process.env.GOOGLE_SERVICES_JSON;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_PROD ? 'Amigo' : 'Amigo Dev',
  slug: 'amigo-map',
  // Source unique de la version : package.json (voir docs/DEPLOYMENT.md § Versions).
  version: packageJson.version,
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: IS_PROD ? 'amigomap' : 'amigomap-dev',
  userInterfaceStyle: 'automatic',
  platforms: ['ios', 'android'],
  ios: {
    bundleIdentifier: BUNDLE_ID,
    buildNumber: String(BUILD_NUMBER),
    supportsTablet: true,
    // « Se connecter avec Apple » (obligatoire sur iOS dès qu'un login social est proposé).
    usesAppleSignIn: true,
  },
  android: {
    package: BUNDLE_ID,
    versionCode: BUILD_NUMBER,
    adaptiveIcon: {
      backgroundColor: '#1159A8',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    ...(GOOGLE_SERVICES_JSON ? { googleServicesFile: GOOGLE_SERVICES_JSON } : {}),
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-apple-authentication',
    // Carte MapLibre (open source, sans clé).
    '@maplibre/maplibre-react-native',
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Amigo utilise votre position uniquement lorsque vous choisissez de la partager en direct avec vos amis.',
        locationAlwaysAndWhenInUsePermission:
          'Autorisez « Toujours » pour que votre partage en direct continue lorsque l’app est fermée. Le partage s’arrête automatiquement à la fin de la durée choisie.',
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    ['expo-notifications', { color: '#208AEF' }],
    '@react-native-community/datetimepicker',
    [
      'expo-camera',
      {
        cameraPermission:
          'Amigo utilise l’appareil photo uniquement pour scanner un QR code d’invitation.',
        microphonePermission: false,
        recordAudioAndroid: false,
      },
    ],
    ...googleSignInPlugin,
    [
      'expo-image-picker',
      {
        photosPermission:
          'Amigo accède à vos photos uniquement pour choisir votre photo de profil.',
        cameraPermission:
          'Amigo utilise l’appareil photo uniquement pour scanner un QR code d’invitation.',
        microphonePermission: false,
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#208AEF',
        image: './assets/images/splash-icon.png',
        imageWidth: 160,
        dark: { backgroundColor: '#121315', image: './assets/images/splash-icon.png' },
      },
    ],
    // Release GitHub : un APK par architecture (≈ 55 Mo au lieu de ≈ 165 Mo).
    ...(process.env.ANDROID_ABI_SPLITS === '1' ? ['./plugins/with-abi-splits'] : []),
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    appEnv: APP_ENV,
    // Mises à jour : « github » = l'app vérifie les releases GitHub et propose
    // l'APK (distribution directe) ; « store » = désactivé (Google Play / App
    // Store gèrent les mises à jour et interdisent l'auto-mise à jour).
    updateChannel: process.env.UPDATE_CHANNEL === 'store' ? 'store' : 'github',
    // Identifiant EAS (créé par `eas init`) : requis pour les notifications push.
    ...(process.env.EAS_PROJECT_ID ? { eas: { projectId: process.env.EAS_PROJECT_ID } } : {}),
  },
});
