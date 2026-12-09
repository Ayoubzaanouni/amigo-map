import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { FormTextField } from '@/components/form/form-text-field';
import { Button, ErrorState, InlineMessage, LoadingState, Screen } from '@/components/ui';
import {
  getActionErrorMessage,
  parseAuthCallback,
  resetPasswordSchema,
  useExchangeAuthCode,
  useUpdatePassword,
  type ResetPasswordInput,
} from '@/features/auth';
import { useTheme } from '@/theme';

/**
 * Cible du lien de réinitialisation (amigomap://reset-password?code=…).
 * 1. échange le code contre une session temporaire ; 2. choix du nouveau mot de passe.
 */
export default function ResetPasswordScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams();
  const parsed = parseAuthCallback(params);
  const code = parsed.kind === 'code' ? parsed.code : null;
  const exchange = useExchangeAuthCode();
  const updatePassword = useUpdatePassword();
  const { mutate: exchangeCode } = exchange;
  const { control, handleSubmit } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', passwordConfirmation: '' },
  });

  useEffect(() => {
    if (code) {
      exchangeCode(code);
    }
  }, [code, exchangeCode]);

  const linkError =
    parsed.kind === 'error' ? parsed.error.userMessage : getActionErrorMessage(exchange.error);
  if (linkError) {
    return (
      <Screen scroll={false} edges={['top', 'bottom']}>
        <ErrorState message={linkError} onRetry={() => router.replace('/forgot-password')} />
      </Screen>
    );
  }
  if (!exchange.isSuccess) {
    return (
      <Screen scroll={false} edges={['top', 'bottom']}>
        <LoadingState label="Vérification du lien…" />
      </Screen>
    );
  }

  const onSubmit = () =>
    void handleSubmit((values) =>
      updatePassword.mutate(values, { onSuccess: () => router.replace('/') }),
    )();
  const errorMessage = getActionErrorMessage(updatePassword.error);

  return (
    <Screen title="Nouveau mot de passe" edges={['top', 'bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        <FormTextField
          control={control}
          name="password"
          label="Nouveau mot de passe"
          helper="Au moins 8 caractères, avec lettres et chiffres."
          revealable
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <FormTextField
          control={control}
          name="passwordConfirmation"
          label="Confirmer le mot de passe"
          revealable
          autoComplete="new-password"
          textContentType="newPassword"
          onSubmitEditing={onSubmit}
        />
        {errorMessage ? <InlineMessage tone="error" message={errorMessage} /> : null}
        <Button label="Enregistrer" loading={updatePassword.isPending} onPress={onSubmit} />
      </View>
    </Screen>
  );
}
