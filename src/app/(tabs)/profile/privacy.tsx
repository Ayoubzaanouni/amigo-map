import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Alert, View } from 'react-native';

import { AppText, Button, Card, InlineMessage, Screen } from '@/components/ui';
import { useDeleteAccount, useExportMyData } from '@/features/account';
import { getActionErrorMessage } from '@/features/auth';
import { PRIVACY_URL, TERMS_URL } from '@/constants/links';
import { useTheme } from '@/theme';

export default function PrivacyScreen() {
  const theme = useTheme();
  const exportData = useExportMyData();
  const deleteAccount = useDeleteAccount();
  const exportError = getActionErrorMessage(exportData.error);
  const deleteError = getActionErrorMessage(deleteAccount.error);

  const confirmDeletion = () =>
    Alert.alert(
      'Supprimer définitivement votre compte ?',
      'Votre profil, vos photos et toutes vos données seront effacés. Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer mon compte',
          style: 'destructive',
          onPress: () => deleteAccount.mutate(),
        },
      ],
    );

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        <Card>
          <AppText variant="heading">Ce que nous protégeons</AppText>
          <AppText color="textMuted">
            Votre profil est privé par défaut et votre localisation n’est jamais partagée sans votre
            autorisation explicite. Les photos envoyées sont débarrassées de leurs métadonnées (dont
            la position GPS).
          </AppText>
        </Card>

        <Card>
          <AppText variant="heading">Sécurité et documents</AppText>
          <Button
            variant="secondary"
            icon="shield"
            label="Utilisateurs bloqués"
            onPress={() => router.push('/profile/blocked')}
          />
          <Button
            variant="ghost"
            label="Politique de confidentialité"
            onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_URL)}
          />
          <Button
            variant="ghost"
            label="Conditions d’utilisation"
            onPress={() => void WebBrowser.openBrowserAsync(TERMS_URL)}
          />
        </Card>

        <Card>
          <AppText variant="heading">Exporter mes données</AppText>
          <AppText color="textMuted">
            Recevez un fichier JSON contenant toutes les données associées à votre compte.
          </AppText>
          {exportError ? <InlineMessage tone="error" message={exportError} /> : null}
          <Button
            variant="secondary"
            label="Exporter mes données"
            loading={exportData.isPending}
            onPress={() => exportData.mutate()}
          />
        </Card>

        <Card>
          <AppText variant="heading">Supprimer mon compte</AppText>
          <AppText color="textMuted">
            Suppression immédiate et définitive de votre compte et de toutes vos données.
          </AppText>
          {deleteError ? <InlineMessage tone="error" message={deleteError} /> : null}
          <Button
            variant="danger"
            icon="delete"
            label="Supprimer mon compte"
            loading={deleteAccount.isPending}
            onPress={confirmDeletion}
          />
        </Card>
      </View>
    </Screen>
  );
}
