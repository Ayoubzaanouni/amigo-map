import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import { AppError } from '@/errors';
import { envResult } from '@/lib/env';

/**
 * Connexion Google native (Android : Credential Manager, iOS : SDK Google).
 * Disponible uniquement si les identifiants OAuth sont configurés
 * (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, et EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID sur iOS).
 * Sinon, le bouton n'est pas affiché : pas de bouton sans effet.
 */
export function isGoogleSignInConfigured(): boolean {
  return envResult.ok && Boolean(envResult.env.googleWebClientId);
}

let configured = false;

function ensureConfigured() {
  if (configured || !envResult.ok) {
    return;
  }
  GoogleSignin.configure({
    webClientId: envResult.env.googleWebClientId,
    iosClientId: envResult.env.googleIosClientId,
  });
  configured = true;
}

/** Ouvre la sélection de compte Google et renvoie le jeton d'identité (ID token). */
export async function requestGoogleIdToken(): Promise<string> {
  if (!isGoogleSignInConfigured()) {
    throw new AppError('configuration');
  }
  ensureConfigured();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) {
      throw new AppError('cancelled');
    }
    if (!response.data.idToken) {
      throw new AppError('unknown', { userMessage: 'Google n’a pas renvoyé de jeton d’identité.' });
    }
    return response.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.IN_PROGRESS) {
        throw new AppError('cancelled', { cause: error });
      }
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new AppError('unknown', {
          userMessage: 'Les services Google Play sont indisponibles sur cet appareil.',
          cause: error,
        });
      }
    }
    throw error;
  }
}

export async function signOutFromGoogle(): Promise<void> {
  if (!configured) {
    return;
  }
  try {
    await GoogleSignin.signOut();
  } catch {
    // Sans conséquence : la session Supabase est déjà fermée.
  }
}
