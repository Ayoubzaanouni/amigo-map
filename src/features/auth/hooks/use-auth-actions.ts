import { useMutation, useQuery } from '@tanstack/react-query';

import { AppError } from '@/errors';

import { authRepository } from '../repositories/auth-repository';
import type {
  ForgotPasswordInput,
  ResetPasswordInput,
  SignInInput,
  SignUpInput,
} from '../schemas/auth-schemas';
import { isAppleSignInAvailable, requestAppleCredential } from '../services/apple-sign-in';
import { emailConfirmationRedirectUrl, passwordResetRedirectUrl } from '../services/auth-links';
import {
  isGoogleSignInConfigured,
  requestGoogleIdToken,
  signOutFromGoogle,
} from '../services/google-sign-in';
import type { SocialProvider } from '../types';

export function useSignIn() {
  return useMutation({
    mutationFn: (input: SignInInput) => authRepository.signInWithPassword(input),
  });
}

export function useSignUp() {
  return useMutation({
    mutationFn: async (input: SignUpInput) => {
      // Vérification préalable pour un message clair (le trigger serveur reste
      // l'autorité et génère un pseudo libre en cas de course).
      const available = await authRepository.isUsernameAvailable(input.username);
      if (!available) {
        throw new AppError('username_taken');
      }
      return authRepository.signUp(input, emailConfirmationRedirectUrl());
    },
  });
}

export function useSocialSignIn() {
  return useMutation({
    mutationFn: async (provider: SocialProvider) => {
      if (provider === 'google') {
        const idToken = await requestGoogleIdToken();
        await authRepository.signInWithIdToken('google', idToken);
        return;
      }
      const { identityToken, rawNonce } = await requestAppleCredential();
      await authRepository.signInWithIdToken('apple', identityToken, rawNonce);
    },
  });
}

/** Fournisseurs sociaux réellement utilisables sur cet appareil. */
export function useAvailableSocialProviders() {
  const apple = useQuery({
    queryKey: ['auth', 'apple-available'],
    queryFn: isAppleSignInAvailable,
    staleTime: Infinity,
  });
  return { google: isGoogleSignInConfigured(), apple: apple.data === true };
}

export function useSignOut() {
  return useMutation({
    mutationFn: async () => {
      await authRepository.signOut();
      await signOutFromGoogle();
    },
  });
}

export function useSendPasswordReset() {
  return useMutation({
    mutationFn: ({ email }: ForgotPasswordInput) =>
      authRepository.sendPasswordReset(email, passwordResetRedirectUrl()),
  });
}

export function useExchangeAuthCode() {
  return useMutation({
    mutationFn: (code: string) => authRepository.exchangeCodeForSession(code),
  });
}

export function useUpdatePassword() {
  return useMutation({
    mutationFn: ({ password }: ResetPasswordInput) => authRepository.updatePassword(password),
  });
}
