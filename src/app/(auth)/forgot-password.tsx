import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { FormTextField } from '@/components/form/form-text-field';
import { Button, InlineMessage, Screen } from '@/components/ui';
import {
  forgotPasswordSchema,
  getActionErrorMessage,
  useSendPasswordReset,
  type ForgotPasswordInput,
} from '@/features/auth';
import { useTheme } from '@/theme';

export default function ForgotPasswordScreen() {
  const theme = useTheme();
  const sendReset = useSendPasswordReset();
  const { control, handleSubmit } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });
  const onSubmit = () => void handleSubmit((values) => sendReset.mutate(values))();
  const errorMessage = getActionErrorMessage(sendReset.error);

  return (
    <Screen
      title="Mot de passe oublié"
      subtitle="Recevez par e-mail un lien pour choisir un nouveau mot de passe."
      edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        <FormTextField
          control={control}
          name="email"
          label="E-mail"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          onSubmitEditing={onSubmit}
        />
        {sendReset.isSuccess ? (
          <InlineMessage
            tone="success"
            message="Si un compte existe avec cette adresse, un e-mail vient d’être envoyé. Ouvrez le lien depuis ce téléphone."
          />
        ) : null}
        {errorMessage ? <InlineMessage tone="error" message={errorMessage} /> : null}
        <Button
          label={sendReset.isSuccess ? 'Renvoyer le lien' : 'Envoyer le lien'}
          loading={sendReset.isPending}
          onPress={onSubmit}
        />
      </View>
    </Screen>
  );
}
