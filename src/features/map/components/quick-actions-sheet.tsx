import { router } from 'expo-router';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Icon } from '@/components/ui';
import { useTheme } from '@/theme';

import { quickActionSections } from '../services/quick-actions';

export interface QuickActionsSheetProps {
  visible: boolean;
  onClose: () => void;
  sharing: boolean;
  onTrip: boolean;
  hasStatus: boolean;
}

/**
 * Feuille d'actions : toutes les actions de l'app en
 * grandes tuiles libellées, ouvertes par le bouton + de la carte.
 */
export function QuickActionsSheet({
  visible,
  onClose,
  sharing,
  onTrip,
  hasStatus,
}: QuickActionsSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sections = quickActionSections({ sharing, onTrip, hasStatus });
  const activeKeys = new Set([
    ...(sharing ? ['live'] : []),
    ...(onTrip ? ['trip'] : []),
    ...(hasStatus ? ['status'] : []),
  ]);

  const go = (href: Parameters<typeof router.push>[0]) => {
    onClose();
    router.push(href);
  };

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
            paddingTop: theme.spacing.sm,
          },
        ]}>
        <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
        <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.md }}>
          {sections.map((section) => (
            <View key={section.title} style={{ gap: theme.spacing.sm }}>
              <AppText variant="label" color="textMuted">
                {section.title}
              </AppText>
              <View style={styles.grid}>
                {section.actions.map((action) => {
                  const active = activeKeys.has(action.key);
                  return (
                    <Pressable
                      key={action.key}
                      accessibilityRole="button"
                      accessibilityLabel={`${action.label}, ${action.hint}`}
                      onPress={() => go(action.href)}
                      style={({ pressed }) => [
                        styles.tile,
                        {
                          borderRadius: theme.radius.lg,
                          borderColor: active ? theme.colors.success : theme.colors.border,
                          backgroundColor: theme.colors.background,
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}>
                      <View
                        style={[
                          styles.iconCircle,
                          {
                            backgroundColor: active
                              ? theme.colors.success
                              : theme.colors.primaryMuted,
                          },
                        ]}>
                        <Icon
                          name={action.icon}
                          size={22}
                          color={active ? 'onPrimary' : 'primary'}
                        />
                      </View>
                      <AppText variant="bodyStrong" align="center" numberOfLines={1}>
                        {action.label}
                      </AppText>
                      <AppText
                        variant="caption"
                        color={active ? 'success' : 'textMuted'}
                        align="center"
                        numberOfLines={1}>
                        {action.hint}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Alerte SOS"
            onPress={() => go('/sos')}
            style={({ pressed }) => [
              styles.sos,
              {
                borderRadius: theme.radius.lg,
                backgroundColor: theme.colors.danger,
                opacity: pressed ? 0.8 : 1,
                gap: theme.spacing.sm,
              },
            ]}>
            <Icon name="sos" color="onPrimary" />
            <AppText variant="bodyStrong" style={{ color: '#FFFFFF' }}>
              Alerte SOS
            </AppText>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '85%' },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    width: '31.5%',
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 4,
    gap: 2,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  sos: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
});
