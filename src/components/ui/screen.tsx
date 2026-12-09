import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { maxContentWidth, useTheme } from '@/theme';

import { AppText } from './app-text';

export interface ScreenProps extends PropsWithChildren {
  title?: string;
  subtitle?: string;
  /** Contenu défilant (formulaires, listes courtes). Désactiver pour les FlatList/cartes. */
  scroll?: boolean;
  /** Bords protégés par la zone sûre. Par défaut : haut (les onglets gèrent le bas). */
  edges?: Edge[];
  headerRight?: ReactNode;
  padded?: boolean;
}

/**
 * Conteneur standard d'écran : zone sûre, fond du thème, gestion du clavier,
 * largeur de contenu limitée sur tablette.
 */
export function Screen({
  title,
  subtitle,
  scroll = true,
  edges = ['top'],
  headerRight,
  padded = true,
  children,
}: ScreenProps) {
  const theme = useTheme();
  const padding = padded ? theme.spacing.lg : 0;

  const header = title ? (
    <View style={[styles.header, { marginBottom: theme.spacing.lg }]}>
      <View style={styles.headerText}>
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="body" color="textMuted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {headerRight}
    </View>
  ) : null;

  const content = (
    <View style={[styles.content, { padding }]}>
      {header}
      {children}
    </View>
  );

  return (
    <SafeAreaView edges={edges} style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            contentInsetAdjustmentBehavior="automatic">
            {content}
          </ScrollView>
        ) : (
          content
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  content: { flex: 1, width: '100%', maxWidth: maxContentWidth, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  headerText: { flex: 1, gap: 4 },
});
