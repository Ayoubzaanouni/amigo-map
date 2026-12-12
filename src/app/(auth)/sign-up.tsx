import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';

import { FormTextField } from '@/components/form/form-text-field';
import { AppText, Button, EmptyState, InlineMessage, Screen } from '@/components/ui';
import { getActionErrorMessage, signUpSchema, useSignUp, type SignUpInput } from '@/features/auth';
import { PRIVACY_URL, TERMS_URL } from '@/constants/links';
import { useTheme } from '@/theme';

export default function SignUpScreen() {
  const theme = useTheme();
  const signUp = useSignUp();
  const { control, handleSubmit, getValues } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      displayName: '',
      username: '',
      email: '',
      password: '',
      passwordConfirmation: '',
    },
  });
  const onSubmit = () => void handleSubmit((values) => signUp.mutate(values))();
  const errorMessage = getActionErrorMessage(signUp.error);

  // Inscription réussie, confirmation d'e-mail requise. Si la confirmation est
  // désactivée côté serveur, la session est ouverte et la garde de navigation
  // redirige automatiquement vers l'application.
  if (signUp.data?.needsEmailConfirmation) {
    return (
      <Screen scroll={false} edges={['bottom']}>
        <EmptyState
          icon="mail"
          title="Vérifiez vos e-mails"
          description={`Si l’adresse ${getValues('email')} n’est pas déjà utilisée, vous allez recevoir un lien pour activer votre compte.`}
          actionLabel="Retour à la connexion"
          onAction={() => router.dismissTo('/sign-in')}
        />
      </Screen>
    );
  }

  return (
    <Screen
      title="Créer un compte"
      subtitle="Votre profil est privé par défaut."
      edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        <FormTextField
          control={control}
          name="displayName"
          label="Prénom ou nom affiché"
          autoComplete="name"
          textContentType="name"
        />
        <FormTextField
          control={control}
          name="username"
          label="Pseudo"
          helper="Vos amis pourront vous inviter grâce à ce pseudo."
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="username"
        />
        <FormTextField
          control={control}
          name="email"
          label="E-mail"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
        <FormTextField
          control={control}
          name="password"
          label="Mot de passe"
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
        <AppText variant="caption" color="textMuted">
          En créant un compte, vous acceptez les{' '}
          <AppText
            variant="caption"
            color="primary"
            accessibilityRole="link"
            onPress={() => void WebBrowser.openBrowserAsync(TERMS_URL)}>
            conditions d’utilisation
          </AppText>{' '}
          (aucun contenu abusif n’est toléré) et la{' '}
          <AppText
            variant="caption"
            color="primary"
            accessibilityRole="link"
            onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_URL)}>
            politique de confidentialité
          </AppText>
          .
        </AppText>
        <Button label="Créer mon compte" loading={signUp.isPending} onPress={onSubmit} />
      </View>
    </Screen>
  );
}
