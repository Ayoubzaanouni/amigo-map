import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import { AppError } from '@/errors';

/** « Se connecter avec Apple » n'existe que sur iOS (13+). */
export async function isAppleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') {
    return false;
  }
  return AppleAuthentication.isAvailableAsync();
}

export interface AppleCredential {
  identityToken: string;
  /** Nonce brut, à transmettre à Supabase qui le compare à son empreinte signée par Apple. */
  rawNonce: string;
}

/**
 * Ouvre la feuille native Apple. Apple reçoit l'empreinte SHA-256 du nonce,
 * Supabase le nonce brut : cela empêche le rejeu d'un jeton intercepté.
 */
export async function requestAppleCredential(): Promise<AppleCredential> {
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    if (!credential.identityToken) {
      throw new AppError('unknown', { userMessage: 'Apple n’a pas renvoyé de jeton d’identité.' });
    }
    return { identityToken: credential.identityToken, rawNonce };
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ERR_REQUEST_CANCELED'
    ) {
      throw new AppError('cancelled', { cause: error });
    }
    throw error;
  }
}
