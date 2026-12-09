import type { ThemePreference } from '@/store/preferences-store';

import type { ColorSchemeName } from './themes';

/**
 * Détermine le thème effectif à partir de la préférence utilisateur et du thème système.
 * Fonction pure, testée unitairement.
 */
export function resolveColorScheme(
  preference: ThemePreference,
  systemScheme: string | null | undefined,
): ColorSchemeName {
  if (preference === 'light' || preference === 'dark') {
    return preference;
  }
  return systemScheme === 'dark' ? 'dark' : 'light';
}
