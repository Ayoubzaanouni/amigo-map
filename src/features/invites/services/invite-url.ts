import Constants from 'expo-constants';

import { WEB_BASE_URL } from '@/constants/links';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

/** Schéma de l'app installée (amigomap ou amigomap-dev). */
function appScheme(): string {
  const scheme = Constants.expoConfig?.scheme;
  return (Array.isArray(scheme) ? scheme[0] : scheme) ?? 'amigomap';
}

/**
 * Lien d'invitation partageable : une page web (GitHub Pages) qui ouvre
 * l'application, ou propose de la télécharger. Contrairement à un lien
 * amigomap://, il est cliquable dans toutes les messageries et lisible par
 * l'appareil photo du téléphone.
 */
export function buildInviteUrl(token: string): string {
  return `${WEB_BASE_URL}/invite/?t=${encodeURIComponent(token)}&s=${appScheme()}`;
}

/**
 * Extrait le jeton d'un QR code ou d'un lien. Accepte :
 * https://…/invite/?t=X, amigomap://invite/X, amigomap-dev://invite/X,
 * exp+…://invite/X, ou le jeton seul. Renvoie null sinon.
 */
export function parseInviteToken(raw: string | null | undefined): string | null {
  const value = (raw ?? '').trim();
  if (!value) return null;
  const query = value.match(/[?&]t=([A-Za-z0-9_-]+)/);
  const path = value.match(/\/invite\/([A-Za-z0-9_-]+)(?:[/?#].*)?$/);
  const candidate = query?.[1] ?? path?.[1] ?? value;
  return TOKEN_PATTERN.test(candidate) ? candidate : null;
}

export function inviteMessage(
  kind: 'friend' | 'group' | 'event',
  name: string,
  url: string,
): string {
  const what =
    kind === 'friend'
      ? 'Ajoute-moi comme ami sur Amigo'
      : kind === 'group'
        ? `Rejoins le groupe « ${name} » sur Amigo`
        : `Rejoins la sortie « ${name} » sur Amigo`;
  return `${what} : ${url}`;
}
