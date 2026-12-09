import { palette, radius, spacing, typography } from './tokens';

/** Couleurs sémantiques : c'est la seule source de couleurs pour les composants. */
export interface ThemeColors {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  textInverse: string;
  primary: string;
  primaryPressed: string;
  primaryMuted: string;
  onPrimary: string;
  accent: string;
  success: string;
  warning: string;
  danger: string;
  overlay: string;
}

export type ColorSchemeName = 'light' | 'dark';

export interface Theme {
  scheme: ColorSchemeName;
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
}

export const lightTheme: Theme = {
  scheme: 'light',
  colors: {
    background: palette.gray50,
    surface: palette.white,
    surfaceMuted: palette.gray100,
    border: palette.gray200,
    text: palette.gray900,
    textMuted: palette.gray600,
    textInverse: palette.white,
    primary: palette.brand500,
    primaryPressed: palette.brand600,
    primaryMuted: palette.brand50,
    onPrimary: palette.white,
    accent: palette.accent500,
    success: palette.success500,
    warning: palette.warning500,
    danger: palette.danger500,
    overlay: 'rgba(0, 0, 0, 0.4)',
  },
  spacing,
  radius,
  typography,
};

export const darkTheme: Theme = {
  scheme: 'dark',
  colors: {
    background: palette.gray900,
    surface: palette.gray850,
    surfaceMuted: palette.gray800,
    border: palette.gray700,
    text: palette.gray50,
    textMuted: palette.gray300,
    textInverse: palette.gray900,
    primary: palette.brand300,
    primaryPressed: palette.brand100,
    primaryMuted: palette.brand700,
    onPrimary: palette.gray900,
    accent: palette.accent500,
    success: palette.success500,
    warning: palette.warning500,
    danger: palette.danger400,
    overlay: 'rgba(0, 0, 0, 0.6)',
  },
  spacing,
  radius,
  typography,
};

export const themes: Record<ColorSchemeName, Theme> = { light: lightTheme, dark: darkTheme };
