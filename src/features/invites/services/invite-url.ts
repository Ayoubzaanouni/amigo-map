import * as Linking from 'expo-linking';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

/** Lien d'invitation ouvrant l'application : amigomap://invite/<jeton>. */
export function buildInviteUrl(token: string): string {
  return Linking.createURL(`invite/${token}`);
}

/**
 * Extrait le jeton d'un QR code ou d'un lien collé. Accepte :
 * amigomap://invite/X, amigomap-dev://invite/X, exp+…://invite/X,
 * https://…/invite/X, ou le jeton seul. Renvoie null si ce n'est pas une invitation Amigo.
 */
export function parseInviteToken(raw: string | null | undefined): string | null {
  const value = (raw ?? '').trim();
  if (!value) return null;
  const match = value.match(/\/invite\/([A-Za-z0-9_-]+)(?:[/?#].*)?$/);
  const candidate = match?.[1] ?? value;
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
