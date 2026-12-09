import * as AppleAuthentication from 'expo-apple-authentication';
import { View } from 'react-native';

import { AppText, Button, InlineMessage } from '@/components/ui';
import { useTheme } from '@/theme';

import { useAvailableSocialProviders, useSocialSignIn } from '../hooks/use-auth-actions';
import { getActionErrorMessage } from '../services/error-message';

/**
 * Boutons de connexion Google / Apple. Chaque bouton n'apparaît que si le
 * fournisseur est configuré et disponible sur l'appareil.
 */
export function SocialSignInButtons() {
  const theme = useTheme();
  const providers = useAvailableSocialProviders();
  const socialSignIn = useSocialSignIn();
  const errorMessage = getActionErrorMessage(socialSignIn.error);

  if (!providers.google && !providers.apple) {
    return null;
  }

  return (
    <View style={{ gap: theme.spacing.md }}>
      <AppText variant="caption" color="textMuted" align="center">
        ou
      </AppText>
      {providers.apple ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={
            theme.scheme === 'dark'
              ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
              : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
          }
          cornerRadius={theme.radius.md}
          style={{ height: 48 }}
          onPress={() => socialSignIn.mutate('apple')}
        />
      ) : null}
      {providers.google ? (
        <Button
          variant="secondary"
          label="Continuer avec Google"
          loading={socialSignIn.isPending && socialSignIn.variables === 'google'}
          onPress={() => socialSignIn.mutate('google')}
        />
      ) : null}
      {errorMessage ? <InlineMessage tone="error" message={errorMessage} /> : null}
    </View>
  );
}
