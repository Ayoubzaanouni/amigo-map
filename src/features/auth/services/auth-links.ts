import * as Linking from 'expo-linking';

/**
 * URLs de retour vers l'application utilisées dans les e-mails d'authentification.
 * Elles doivent figurer dans la liste blanche « Redirect URLs » de Supabase
 * (supabase/config.jsonc en local, tableau de bord en production).
 */
export function emailConfirmationRedirectUrl(): string {
  return Linking.createURL('auth/callback');
}

export function passwordResetRedirectUrl(): string {
  return Linking.createURL('reset-password');
}
