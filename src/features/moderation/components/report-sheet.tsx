import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, InlineMessage, ListItem, TextField } from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { useTheme } from '@/theme';

import { REPORT_REASONS } from '../constants';
import { useBlockUser, useReportUser } from '../hooks/use-moderation';
import type { ModerationTarget, ReportReason } from '../types';
import { CheckMark } from './check-mark';

export interface ReportSheetProps {
  target: ModerationTarget | null;
  onClose: () => void;
}

/** Signaler une personne (ou l'un de ses messages), avec possibilité de la bloquer. */
export function ReportSheet({ target, onClose }: ReportSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const report = useReportUser();
  const block = useBlockUser();
  const error = getActionErrorMessage(report.error) ?? getActionErrorMessage(block.error);
  const done = report.isSuccess;

  const close = () => {
    setReason(null);
    setDetails('');
    report.reset();
    block.reset();
    onClose();
  };

  const submit = async () => {
    if (!target || !reason) return;
    await report.mutateAsync({
      userId: target.userId,
      reason,
      details,
      messageId: target.messageId,
    });
    if (alsoBlock) await block.mutateAsync(target.userId);
  };

  return (
    <Modal visible={target !== null} transparent animationType="slide" onRequestClose={close}>
      <Pressable
        style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
        onPress={close}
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
        {done ? (
          <>
            <AppText variant="heading" align="center">
              Merci pour votre signalement
            </AppText>
            <AppText color="textMuted" align="center">
              Notre équipe l’examinera dans les 24 heures.
              {alsoBlock
                ? ` ${target?.displayName ?? 'Cette personne'} est bloquée : vous ne verrez plus ses messages.`
                : ''}
            </AppText>
            <Button label="Fermer" onPress={close} />
          </>
        ) : (
          <>
            <AppText variant="heading" align="center">
              {target?.messageId ? 'Signaler ce message' : `Signaler ${target?.displayName ?? ''}`}
            </AppText>
            <View>
              {REPORT_REASONS.map((r) => (
                <ListItem
                  key={r.value}
                  title={r.label}
                  trailing={<CheckMark checked={reason === r.value} />}
                  onPress={() => setReason(r.value)}
                />
              ))}
            </View>
            <TextField
              label="Précisions (facultatif)"
              value={details}
              onChangeText={setDetails}
              maxLength={500}
              multiline
            />
            <ListItem
              title={`Bloquer aussi ${target?.displayName ?? 'cette personne'}`}
              subtitle="Elle ne pourra plus vous contacter ni voir votre localisation."
              trailing={<CheckMark checked={alsoBlock} />}
              onPress={() => setAlsoBlock((v) => !v)}
            />
            {error ? <InlineMessage tone="error" message={error} /> : null}
            <Button
              variant="danger"
              label="Envoyer le signalement"
              disabled={!reason}
              loading={report.isPending || block.isPending}
              onPress={() => void submit()}
            />
            <Button variant="ghost" label="Annuler" onPress={close} />
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
