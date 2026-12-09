// API publique de la feature « auth ». Les autres modules n'importent que d'ici.
export { SocialSignInButtons } from './components/social-sign-in-buttons';
export {
  useAvailableSocialProviders,
  useExchangeAuthCode,
  useSendPasswordReset,
  useSignIn,
  useSignOut,
  useSignUp,
  useSocialSignIn,
  useUpdatePassword,
} from './hooks/use-auth-actions';
export { useAuthListener } from './hooks/use-auth-listener';
export {
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type SignInInput,
  type SignUpInput,
} from './schemas/auth-schemas';
export { parseAuthCallback } from './services/auth-callback';
export { getActionErrorMessage } from './services/error-message';
export { useCurrentUserId, useSessionStore } from './session-store';
export type { AuthSession, AuthStatus } from './types';
