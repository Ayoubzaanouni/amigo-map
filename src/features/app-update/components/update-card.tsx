import { Linking } from 'react-native';

import { AppText, Button, Card, InlineMessage } from '@/components/ui';
import { toAppError } from '@/errors';

import { useAppUpdate } from '../hooks/use-app-update';
import { appVariant, currentVersion, updatesSupported } from '../repositories/update-repository';

/** Version installée et vérification manuelle des mises à jour (écran Profil). */
export function UpdateCard() {
  const update = useAppUpdate();
  const checked = update.isFetched && !update.isFetching;

  return (
    <Card>
      <AppText variant="heading">Application</AppText>
      <AppText color="textMuted">
        Amigo{appVariant === 'development' ? ' Dev' : ''} · version {currentVersion}
      </AppText>
      {!updatesSupported ? (
        <AppText variant="caption" color="textMuted">
          Les mises à jour sont proposées par votre magasin d’applications.
        </AppText>
      ) : (
        <>
          {update.isError ? (
            <InlineMessage tone="error" message={toAppError(update.error).userMessage} />
          ) : checked && update.data ? (
            <InlineMessage
              tone="info"
              message={`La version ${update.data.version} est disponible.`}
            />
          ) : checked ? (
            <InlineMessage tone="success" message="Vous avez la dernière version." />
          ) : null}
          {update.data ? (
            <Button
              icon="refresh"
              label={`Télécharger la version ${update.data.version}`}
              onPress={() => update.data && void Linking.openURL(update.data.downloadUrl)}
            />
          ) : (
            <Button
              variant="secondary"
              icon="refresh"
              label="Rechercher une mise à jour"
              loading={update.isFetching}
              onPress={() => void update.refetch()}
            />
          )}
        </>
      )}
    </Card>
  );
}
