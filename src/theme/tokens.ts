import { Platform } from 'react-native';

/**
 * Tokens de design : valeurs brutes partagées par les thèmes clair et sombre.
 * Les composants n'utilisent jamais ces valeurs directement pour les couleurs :
 * ils passent par les couleurs sémantiques du thème (voir `themes.ts`).
 */

export const palette = {
  // Couleur de marque : bleu « horizon » (cartographie, confiance).
  brand50: '#EEF6FF',
  brand100: '#D9EAFF',
  brand300: '#8FC2FF',
  brand500: '#208AEF',
  brand600: '#1570D1',
  brand700: '#1159A8',
  // Accent chaleureux (sorties, rencontres).
  accent500: '#FF7A59',
  // Neutres.
  white: '#FFFFFF',
  gray50: '#F7F8FA',
  gray100: '#EFF1F4',
  gray200: '#E1E4E9',
  gray300: '#C9CED6',
  gray500: '#878E99',
  gray600: '#60646C',
  gray700: '#3C4047',
  gray800: '#24272C',
  gray850: '#1B1D21',
  gray900: '#121315',
  black: '#000000',
  // États.
  success500: '#1F9D63',
  warning500: '#E5A00D',
  danger500: '#E5484D',
  danger400: '#F2555A',
} as const;

/** Espacements sur une grille de 4 points. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export const typography = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
} as const;

export type TypographyVariant = keyof typeof typography;

/** Largeur maximale du contenu sur tablette / grand écran. */
export const maxContentWidth = 640;

/** Taille minimale d'une zone tactile (recommandations iOS/Android). */
export const minTouchTarget = 44;

/**
 * Hauteur approximative de la barre d'onglets native, qui se superpose au
 * contenu des écrans plein écran (carte). À ajouter à la marge basse.
 */
export const bottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
