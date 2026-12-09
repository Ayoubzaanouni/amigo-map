import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, Share, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, InlineMessage } from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { toAppError } from '@/errors';
import { useTheme } from '@/theme';

import { useInviteLink, useRegenerateInviteLink } from '../hooks/use-invites';
import { inviteMessage } from '../services/invite-url';
import type { InviteKind } from '../types';

export interface InviteSheetProps {
  visible: boolean;
  onClose: () => void;
  kind: InviteKind;
  targetId?: string;
  /** Nom du groupe ou de la sortie (texte du message partagé). */
  name?: string;
}

const TITLES: Record<InviteKind, string> = {
  friend: 'Mon QR code ami',
  group: 'Inviter dans le groupe',
  event: 'Inviter à la sortie',
};

const HINTS: Record<InviteKind, string> = {
  friend:
    'Faites scanner ce QR code ou envoyez le lien : la personne deviendra votre amie après confirmation.',
  group: 'Toute personne qui ouvre ce lien pourra rejoindre le groupe après confirmation.',
  event: 'Toute personne qui ouvre ce lien sera invitée à la sortie et pourra répondre.',
};

/**
 * Invitation par QR code et par lien (valable 7 jours). Rejoindre un groupe
 * ne partage jamais la localisation : elle reste soumise à autorisation.
 */
export function InviteSheet({ visible, onClose, kind, targetId, name = '' }: InviteSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const link = useInviteLink(kind, targetId, visible);
  const regenerate = useRegenerateInviteLink(kind, targetId);
  const [copied, setCopied] = useState(false);
  const current = regenerate.data ?? link.data;
  const error = link.isError
    ? toAppError(link.error).userMessage
    : getActionErrorMessage(regenerate.error);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
        onPress={onClose}
      />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: theme.colors.surface,
            paddingBottom: insets.bottom + theme.spacing.lg,
            padding: theme.spacing.xl,
            gap: theme.spacing.md,
            borderTopLeftRadius: theme.radius.xl,
            borderTopRightRadius: theme.radius.xl,
          },
        ]}>
        <AppText variant="heading" align="center">
          {TITLES[kind]}
        </AppText>
        {name ? (
          <AppText color="textMuted" align="center">
            {name}
          </AppText>
        ) : null}
        {error ? <InlineMessage tone="error" message={error} /> : null}
        <View style={styles.qr}>
          {current ? (
            // Fond blanc obligatoire pour que le QR code reste lisible en thème sombre.
            <View
              style={{ padding: 16, backgroundColor: '#FFFFFF', borderRadius: theme.radius.lg }}>
              <QRCode value={current.url} size={200} color="#121315" backgroundColor="#FFFFFF" />
            </View>
          ) : (
            <ActivityIndicator color={theme.colors.primary} />
          )}
        </View>
        {current ? (
          <AppText variant="caption" color="textMuted" align="center" selectable numberOfLines={2}>
            {current.url}
          </AppText>
        ) : null}
        <AppText variant="caption" color="textMuted" align="center">
          {HINTS[kind]} Lien valable jusqu’au{' '}
          {current ? new Date(current.expiresAt).toLocaleDateString('fr-FR') : '…'}.
        </AppText>
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Button
              icon="send"
              label="Partager"
              disabled={!current}
              onPress={() =>
                current && Share.share({ message: inviteMessage(kind, name, current.url) })
              }
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              variant="secondary"
              icon={copied ? 'check' : 'add'}
              label={copied ? 'Copié' : 'Copier le lien'}
              disabled={!current}
              onPress={async () => {
                if (!current) return;
                await Clipboard.setStringAsync(current.url);
                setCopied(true);
              }}
            />
          </View>
        </View>
        <Button
          variant="ghost"
          icon="refresh"
          label="Nouveau lien (désactive l’ancien)"
          loading={regenerate.isPending}
          disabled={!current}
          onPress={() => current && regenerate.mutate(current.token)}
        />
        <Button variant="ghost" label="Fermer" onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  qr: { alignItems: 'center', justifyContent: 'center', minHeight: 232 },
});
