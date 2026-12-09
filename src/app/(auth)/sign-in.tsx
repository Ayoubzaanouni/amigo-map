import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { FormTextField } from '@/components/form/form-text-field';
import { AppText, Button, InlineMessage, Screen } from '@/components/ui';
import {
  getActionErrorMessage,
  signInSchema,
  SocialSignInButtons,
  useSignIn,
  type SignInInput,
} from '@/features/auth';
import { useTheme } from '@/theme';

export default function SignInScreen() {
  const theme = useTheme();
  const signIn = useSignIn();
  const { control, handleSubmit } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });
  const onSubmit = () => void handleSubmit((values) => signIn.mutate(values))();
  const errorMessage = getActionErrorMessage(signIn.error);

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flex: 1, justifyContent: 'center', gap: theme.spacing.xl }}>
        <View style={{ gap: theme.spacing.xs }}>
          <AppText variant="display">Amigo</AppText>
          <AppText color="textMuted">Gardez le contact avec vos amis, où qu’ils habitent.</AppText>
        </View>

        <View style={{ gap: theme.spacing.lg }}>
          <FormTextField
            control={control}
            name="email"
            label="E-mail"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
          />
          <FormTextField
            control={control}
            name="password"
            label="Mot de passe"
            revealable
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={onSubmit}
          />
          {errorMessage ? <InlineMessage tone="error" message={errorMessage} /> : null}
          <Button label="Se connecter" loading={signIn.isPending} onPress={onSubmit} />
          <Link href="/forgot-password" asChild>
            <Button variant="ghost" label="Mot de passe oublié ?" />
          </Link>
        </View>

        <SocialSignInButtons />

        <View style={{ alignItems: 'center', gap: theme.spacing.xs }}>
          <AppText color="textMuted">Pas encore de compte ?</AppText>
          <Link href="/sign-up" asChild>
            <Button variant="secondary" label="Créer un compte" />
          </Link>
        </View>
      </View>
    </Screen>
  );
}
