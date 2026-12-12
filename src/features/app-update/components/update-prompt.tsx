import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Icon } from '@/components/ui';
import { usePreferencesStore } from '@/store/preferences-store';
import { useTheme } from '@/theme';

import { useAppUpdate } from '../hooks/use-app-update';
import { currentVersion } from '../repositories/update-repository';

/**
 * Propose la nouvelle version au lancement. « Plus tard » masque cette version
 * précise (une version suivante sera de nouveau proposée).
 */
export function UpdatePrompt() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const update = useAppUpdate();
  const dismissed = usePreferencesStore((s) => s.dismissedUpdateVersion);
  const dismiss = usePreferencesStore((s) => s.setDismissedUpdateVersion);
  const available = update.data;
  const visible = Boolean(available && available.version !== dismissed);

  if (!available) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => dismiss(available.version)}>
      <Pressable
        style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
        onPress={() => dismiss(available.version)}
      />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: theme.colors.surface,
            padding: theme.spacing.xl,
            paddingBottom: insets.bottom + theme.spacing.lg,
            gap: theme.spacing.md,
            borderTopLeftRadius: theme.radius.xl,
            borderTopRightRadius: theme.radius.xl,
          },
        ]}>
        <View style={{ alignItems: 'center' }}>
          <Icon name="refresh" size={36} color="primary" />
        </View>
        <AppText variant="heading" align="center">
          Nouvelle version disponible
        </AppText>
        <AppText color="textMuted" align="center">
          Amigo {available.version} est disponible (vous avez la {currentVersion}).
          {available.sizeMb ? ` Téléchargement d’environ ${available.sizeMb} Mo.` : ''}
        </AppText>
        <AppText variant="caption" color="textMuted" align="center">
          Une fois le fichier téléchargé, ouvrez-le pour installer la mise à jour : vos données sont
          conservées.
        </AppText>
        <Button
          icon="refresh"
          label="Télécharger la mise à jour"
          onPress={() => {
            dismiss(available.version);
            void Linking.openURL(available.downloadUrl);
          }}
        />
        <Button
          variant="ghost"
          label="Voir les nouveautés"
          onPress={() => void Linking.openURL(available.releaseUrl)}
        />
        <Button variant="ghost" label="Plus tard" onPress={() => dismiss(available.version)} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
