import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { ErrorState, LoadingState, Screen } from '@/components/ui';
import { getActionErrorMessage, parseAuthCallback, useExchangeAuthCode } from '@/features/auth';

/**
 * Cible du lien de confirmation d'e-mail (amigomap://auth/callback?code=…).
 * Échange le code contre une session ; la garde de navigation prend le relais.
 */
export default function AuthCallbackScreen() {
  const params = useLocalSearchParams();
  const exchange = useExchangeAuthCode();
  const parsed = parseAuthCallback(params);
  const code = parsed.kind === 'code' ? parsed.code : null;
  const { mutate } = exchange;

  useEffect(() => {
    if (code) {
      mutate(code, { onSuccess: () => router.replace('/') });
    }
  }, [code, mutate]);

  const errorMessage =
    parsed.kind === 'error' ? parsed.error.userMessage : getActionErrorMessage(exchange.error);

  return (
    <Screen scroll={false} edges={['top', 'bottom']}>
      {errorMessage ? (
        <ErrorState message={errorMessage} onRetry={() => router.replace('/')} />
      ) : (
        <LoadingState label="Activation de votre compte…" />
      )}
    </Screen>
  );
}
