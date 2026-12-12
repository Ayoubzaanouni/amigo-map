import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { UPDATE_REPO } from '@/constants/links';
import { AppError } from '@/errors';

import { abiFor, findUpdate } from '../services/update-logic';
import type { AppVariant, AvailableUpdate, GithubRelease } from '../types';

interface AppExtra {
  appEnv?: AppVariant;
  updateChannel?: 'github' | 'store';
}

const extra = (Constants.expoConfig?.extra ?? {}) as AppExtra;

/** Version installée (package.json, via app.config.ts). */
export const currentVersion = Constants.expoConfig?.version ?? '0.0.0';
export const appVariant: AppVariant = extra.appEnv === 'production' ? 'production' : 'development';

/**
 * La vérification n'a de sens que pour les APK Android distribués directement
 * (GitHub). Les versions des stores sont mises à jour par le store.
 */
export const updatesSupported = Platform.OS === 'android' && extra.updateChannel !== 'store';

/** Interroge la dernière release publique (API GitHub, sans authentification). */
export async function fetchAvailableUpdate(): Promise<AvailableUpdate | null> {
  let response: Response;
  try {
    response = await fetch(`https://api.github.com/repos/${UPDATE_REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
  } catch (error) {
    throw new AppError('network', { cause: error });
  }
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new AppError(
      response.status === 403 || response.status === 429 ? 'rate_limited' : 'unknown',
    );
  }
  const release = (await response.json()) as GithubRelease;
  return findUpdate(release, currentVersion, appVariant, abiFor(Device.supportedCpuArchitectures));
}
