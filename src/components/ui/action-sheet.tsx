import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { minTouchTarget, useTheme } from '@/theme';

import { AppText } from './app-text';

export interface ActionSheetAction {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

export interface ActionSheetProps {
  visible: boolean;
  title?: string;
  /** Contenu libre affiché au-dessus des actions (ex. : choix d'une réaction). */
  header?: ReactNode;
  actions: readonly ActionSheetAction[];
  onClose: () => void;
}

/** Feuille d'actions en bas d'écran (nombre d'actions illimité, iOS et Android). */
export function ActionSheet({ visible, title, header, actions, onClose }: ActionSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Fermer"
      />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: theme.colors.surface,
            borderTopLeftRadius: theme.radius.xl,
            borderTopRightRadius: theme.radius.xl,
            paddingBottom: insets.bottom + theme.spacing.md,
            paddingHorizontal: theme.spacing.lg,
            paddingTop: theme.spacing.lg,
          },
        ]}>
        {title ? (
          <AppText variant="label" color="textMuted" align="center" style={{ marginBottom: 8 }}>
            {title}
          </AppText>
        ) : null}
        {header}
        {actions.map((action) => (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              action.onPress();
            }}
            style={({ pressed }) => [
              styles.action,
              { borderBottomColor: theme.colors.border, opacity: pressed ? 0.6 : 1 },
            ]}>
            <AppText
              variant="bodyStrong"
              color={action.destructive ? 'danger' : 'primary'}
              align="center">
              {action.label}
            </AppText>
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.action}>
          <AppText variant="bodyStrong" color="textMuted" align="center">
            Annuler
          </AppText>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  action: {
    minHeight: minTouchTarget + 8,
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
