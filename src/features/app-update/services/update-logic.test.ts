import type { GithubRelease } from '../types';
import {
  abiFor,
  apkNameFor,
  CHECK_INTERVAL_MS,
  compareVersions,
  findUpdate,
  parseVersion,
  shouldAutoCheck,
} from './update-logic';

const release = (tag: string, extra: Partial<GithubRelease> = {}): GithubRelease => ({
  tag_name: tag,
  html_url: `https://github.com/x/y/releases/tag/${tag}`,
  published_at: '2026-12-20T10:00:00Z',
  assets: [
    {
      name: `amigo-${tag}.apk`,
      browser_download_url: `https://dl/amigo-${tag}.apk`,
      size: 174_063_616,
    },
    {
      name: `amigo-dev-${tag}.apk`,
      browser_download_url: `https://dl/amigo-dev-${tag}.apk`,
      size: 174_063_616,
    },
    { name: `amigo-${tag}.aab`, browser_download_url: `https://dl/amigo-${tag}.aab`, size: 1 },
  ],
  ...extra,
});

describe('mises à jour', () => {
  it('compare les versions numériquement (1.10.0 > 1.9.0)', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBeGreaterThan(0);
    expect(compareVersions('v1.1.0', '1.1.0')).toBe(0);
    expect(compareVersions('1.0.9', '1.1.0')).toBeLessThan(0);
    expect(parseVersion('1.2')).toBeNull();
  });

  it('choisit l’APK de la bonne variante', () => {
    expect(apkNameFor('development', '1.2.0')).toBe('amigo-dev-v1.2.0.apk');
    expect(apkNameFor('production', 'v1.2.0')).toBe('amigo-v1.2.0.apk');
  });

  it('choisit l’APK de l’architecture du téléphone', () => {
    expect(abiFor(['arm64-v8a', 'armeabi-v7a', 'armeabi'])).toBe('arm64');
    expect(abiFor(['armeabi-v7a', 'armeabi'])).toBe('armv7');
    expect(abiFor(null)).toBe('arm64');
    expect(apkNameFor('production', '1.4.1', 'armv7')).toBe('amigo-v1.4.1-armv7.apk');
    expect(apkNameFor('development', '1.4.1', 'arm64')).toBe('amigo-dev-v1.4.1.apk');
    const r = release('v1.4.1');
    r.assets.push({
      name: 'amigo-v1.4.1-armv7.apk',
      browser_download_url: 'https://dl/armv7',
      size: 1,
    });
    expect(findUpdate(r, '1.4.0', 'production', 'armv7')?.downloadUrl).toBe('https://dl/armv7');
  });

  it('propose la nouvelle version avec le bon fichier', () => {
    expect(findUpdate(release('v1.2.0'), '1.1.0', 'development')).toEqual({
      version: '1.2.0',
      downloadUrl: 'https://dl/amigo-dev-v1.2.0.apk',
      releaseUrl: 'https://github.com/x/y/releases/tag/v1.2.0',
      publishedAt: '2026-12-20T10:00:00Z',
      sizeMb: 166,
    });
    expect(findUpdate(release('v1.2.0'), '1.1.0', 'production')?.downloadUrl).toBe(
      'https://dl/amigo-v1.2.0.apk',
    );
  });

  it('ne propose rien si l’app est à jour, en préversion ou sans APK', () => {
    expect(findUpdate(release('v1.1.0'), '1.1.0', 'production')).toBeNull();
    expect(findUpdate(release('v1.0.0'), '1.1.0', 'production')).toBeNull();
    expect(findUpdate(release('v2.0.0', { prerelease: true }), '1.1.0', 'production')).toBeNull();
    expect(findUpdate(release('v2.0.0', { assets: [] }), '1.1.0', 'production')).toBeNull();
  });

  it('limite les vérifications automatiques à une toutes les 6 h', () => {
    expect(shouldAutoCheck(null)).toBe(true);
    expect(shouldAutoCheck(1_000, 1_000 + CHECK_INTERVAL_MS - 1)).toBe(false);
    expect(shouldAutoCheck(1_000, 1_000 + CHECK_INTERVAL_MS)).toBe(true);
  });
});
