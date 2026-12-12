import type { ApkAbi, AppVariant, AvailableUpdate, GithubRelease } from '../types';

/** Intervalle minimal entre deux vérifications automatiques. */
export const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

/** « v1.10.2 » → [1, 10, 2] ; null si le format n'est pas x.y.z. */
export function parseVersion(raw: string): [number, number, number] | null {
  const match = raw
    .trim()
    .replace(/^v/i, '')
    .match(/^(\d+)\.(\d+)\.(\d+)$/);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/** > 0 si a est plus récente que b, < 0 si plus ancienne, 0 si égale. */
export function compareVersions(a: string, b: string): number {
  const va = parseVersion(a);
  const vb = parseVersion(b);
  if (!va || !vb) return 0;
  for (let i = 0; i < 3; i++) {
    const diff = va[i]! - vb[i]!;
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Architecture à partir de la liste du système (Device.supportedCpuArchitectures).
 * 64 bits par défaut (inclut les appareils inconnus et les émulateurs).
 */
export function abiFor(supported: readonly string[] | null | undefined): ApkAbi {
  const list = supported ?? [];
  return !list.includes('arm64-v8a') && list.includes('armeabi-v7a') ? 'armv7' : 'arm64';
}

/**
 * Nom du fichier à installer selon la variante et l'architecture. L'APK 64 bits
 * garde le nom historique (`amigo-vX.apk`) : les versions 1.2 à 1.4, qui ne
 * connaissent que ce nom, continuent de se mettre à jour.
 */
export function apkNameFor(variant: AppVariant, version: string, abi: ApkAbi = 'arm64'): string {
  const tag = `v${version.replace(/^v/i, '')}`;
  const base = variant === 'development' ? `amigo-dev-${tag}` : `amigo-${tag}`;
  return abi === 'armv7' ? `${base}-armv7.apk` : `${base}.apk`;
}

/**
 * Mise à jour à proposer, ou null si l'app est à jour, si la release n'est pas
 * publiée (brouillon, préversion) ou si elle ne contient pas l'APK attendu.
 */
export function findUpdate(
  release: GithubRelease,
  currentVersion: string,
  variant: AppVariant,
  abi: ApkAbi = 'arm64',
): AvailableUpdate | null {
  if (release.draft || release.prerelease) return null;
  const version = release.tag_name.replace(/^v/i, '');
  if (!parseVersion(version) || compareVersions(version, currentVersion) <= 0) return null;
  const asset = release.assets.find((a) => a.name === apkNameFor(variant, version, abi));
  if (!asset) return null;
  return {
    version,
    downloadUrl: asset.browser_download_url,
    releaseUrl: release.html_url,
    publishedAt: release.published_at,
    sizeMb: asset.size > 0 ? Math.round(asset.size / 1048576) : null,
  };
}

/** Faut-il vérifier automatiquement (dernière vérification trop ancienne) ? */
export function shouldAutoCheck(lastCheckedAt: number | null, now: number = Date.now()): boolean {
  return lastCheckedAt === null || now - lastCheckedAt >= CHECK_INTERVAL_MS;
}
