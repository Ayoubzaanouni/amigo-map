import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { randomBytes as mockRandomBytes } from 'node:crypto';

import { encryptedStorage } from './encrypted-storage';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    AFTER_FIRST_UNLOCK: 'AFTER_FIRST_UNLOCK',
    setItemAsync: jest.fn(async (k: string, v: string) => void store.set(k, v)),
    getItemAsync: jest.fn(async (k: string) => store.get(k) ?? null),
    deleteItemAsync: jest.fn(async (k: string) => void store.delete(k)),
  };
});

jest.mock('expo-crypto', () => ({
  getRandomBytes: (size: number) => new Uint8Array(mockRandomBytes(size)),
}));

const SESSION = JSON.stringify({ access_token: 'jeton-secret', user: { id: '42' } });

describe('encryptedStorage', () => {
  beforeEach(() => AsyncStorage.clear());

  it('relit la valeur enregistrée', async () => {
    await encryptedStorage.setItem('sb-auth-token', SESSION);
    expect(await encryptedStorage.getItem('sb-auth-token')).toBe(SESSION);
  });

  it('ne stocke jamais la session en clair dans AsyncStorage', async () => {
    await encryptedStorage.setItem('sb-auth-token', SESSION);
    const raw = await AsyncStorage.getItem('sb-auth-token');
    expect(raw).not.toBeNull();
    expect(raw).not.toContain('jeton-secret');
  });

  it('range la clé de chiffrement dans le stockage sécurisé', async () => {
    await encryptedStorage.setItem('sb-auth-token', SESSION);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      'amigo.session-key.sb-auth-token',
      expect.stringMatching(/^[0-9a-f]{64}$/),
      expect.anything(),
    );
  });

  it('supprime la session et sa clé', async () => {
    await encryptedStorage.setItem('sb-auth-token', SESSION);
    await encryptedStorage.removeItem('sb-auth-token');
    expect(await encryptedStorage.getItem('sb-auth-token')).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(
      'amigo.session-key.sb-auth-token',
      expect.anything(),
    );
  });

  it('renvoie null si la clé a disparu (réinstallation, trousseau effacé)', async () => {
    await encryptedStorage.setItem('sb-auth-token', SESSION);
    await SecureStore.deleteItemAsync('amigo.session-key.sb-auth-token');
    expect(await encryptedStorage.getItem('sb-auth-token')).toBeNull();
  });
});
