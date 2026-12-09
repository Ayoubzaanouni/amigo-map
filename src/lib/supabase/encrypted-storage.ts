import AsyncStorage from '@react-native-async-storage/async-storage';
import aesjs from 'aes-js';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

/**
 * Stockage chiffré de la session Supabase.
 *
 * Le trousseau sécurisé (Keychain iOS / Keystore Android) est fiable mais limité
 * en taille (~2 Ko sur certaines versions d'iOS), alors qu'une session Supabase
 * peut dépasser cette taille. On y stocke donc uniquement une clé AES-256
 * aléatoire par entrée ; la session elle-même est chiffrée (AES-CTR) et rangée
 * dans AsyncStorage. Sans accès au trousseau, les données sont illisibles.
 */
const KEY_PREFIX = 'amigo.session-key.';

const secureStoreOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

function secureKeyName(key: string): string {
  // SecureStore n'accepte que [A-Za-z0-9._-] dans les noms de clés.
  return KEY_PREFIX + key.replace(/[^A-Za-z0-9._-]/g, '_');
}

async function encrypt(key: string, value: string): Promise<string> {
  const encryptionKey = Crypto.getRandomBytes(256 / 8);
  const cipher = new aesjs.ModeOfOperation.ctr(encryptionKey, new aesjs.Counter(1));
  const encryptedBytes = cipher.encrypt(aesjs.utils.utf8.toBytes(value));
  await SecureStore.setItemAsync(
    secureKeyName(key),
    aesjs.utils.hex.fromBytes(encryptionKey),
    secureStoreOptions,
  );
  return aesjs.utils.hex.fromBytes(encryptedBytes);
}

async function decrypt(key: string, value: string): Promise<string | null> {
  const encryptionKeyHex = await SecureStore.getItemAsync(secureKeyName(key), secureStoreOptions);
  if (!encryptionKeyHex) {
    return null;
  }
  const cipher = new aesjs.ModeOfOperation.ctr(
    aesjs.utils.hex.toBytes(encryptionKeyHex),
    new aesjs.Counter(1),
  );
  const decryptedBytes = cipher.decrypt(aesjs.utils.hex.toBytes(value));
  return aesjs.utils.utf8.fromBytes(decryptedBytes);
}

/** Adaptateur de stockage compatible avec l'option `auth.storage` de supabase-js. */
export const encryptedStorage = {
  async getItem(key: string): Promise<string | null> {
    const encrypted = await AsyncStorage.getItem(key);
    if (!encrypted) {
      return null;
    }
    return decrypt(key, encrypted);
  },
  async setItem(key: string, value: string): Promise<void> {
    const encrypted = await encrypt(key, value);
    await AsyncStorage.setItem(key, encrypted);
  },
  async removeItem(key: string): Promise<void> {
    await AsyncStorage.removeItem(key);
    await SecureStore.deleteItemAsync(secureKeyName(key), secureStoreOptions);
  },
};
