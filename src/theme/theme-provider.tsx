import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { createContext, use, useMemo, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';

import { usePreferencesStore } from '@/store/preferences-store';

import { resolveColorScheme } from './resolve-color-scheme';
import { themes, type Theme } from './themes';

const ThemeContext = createContext<Theme | null>(null);

/**
 * Fournit le thème de l'application (design system) ET le thème de navigation
 * (en-têtes, fonds d'écran d'Expo Router), synchronisés.
 */
export function AppThemeProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme();
  const preference = usePreferencesStore((state) => state.themePreference);
  const theme = themes[resolveColorScheme(preference, systemScheme)];

  const navigationTheme = useMemo(() => {
    const base = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.colors.primary,
        background: theme.colors.background,
        card: theme.colors.surface,
        text: theme.colors.text,
        border: theme.colors.border,
      },
    };
  }, [theme]);

  return (
    <ThemeContext value={theme}>
      <NavigationThemeProvider value={navigationTheme}>{children}</NavigationThemeProvider>
    </ThemeContext>
  );
}

/** Accès au thème courant. Doit être utilisé sous `AppThemeProvider`. */
export function useTheme(): Theme {
  const theme = use(ThemeContext);
  if (!theme) {
    throw new Error('useTheme doit être utilisé à l’intérieur de <AppThemeProvider>.');
  }
  return theme;
}
