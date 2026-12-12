/**
 * Pages web publiques (GitHub Pages du dépôt) : politique de confidentialité,
 * conditions d'utilisation et redirection des liens d'invitation.
 * Remplaçable par EXPO_PUBLIC_WEB_BASE_URL (ex. un domaine personnel).
 */
export const WEB_BASE_URL = (
  process.env.EXPO_PUBLIC_WEB_BASE_URL || 'https://ayoubzaanouni.github.io/amigo-map'
).replace(/\/+$/, '');

export const PRIVACY_URL = `${WEB_BASE_URL}/PRIVACY.html`;
export const TERMS_URL = `${WEB_BASE_URL}/TERMS.html`;

/** Dépôt GitHub dont les releases servent de canal de mise à jour (APK). */
export const UPDATE_REPO = process.env.EXPO_PUBLIC_UPDATE_REPO || 'Ayoubzaanouni/amigo-map';
