import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import {
  AppText,
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  InlineMessage,
  LoadingState,
  Screen,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { getActionErrorMessage, useSessionStore } from '@/features/auth';
import { formatEventWhen } from '@/features/events';
import { GroupAvatar } from '@/features/groups';
import {
  parseInviteToken,
  useAcceptInvite,
  useInvitePreview,
  usePendingInviteStore,
  type InvitePreview,
} from '@/features/invites';
import { useTheme } from '@/theme';

const STATUS_MESSAGES: Record<Exclude<InvitePreview['status'], 'valid'>, string> = {
  expired: 'Cette invitation a expiré. Demandez un nouveau lien.',
  revoked: 'Cette invitation a été désactivée par son auteur.',
  own: 'C’est votre propre invitation : partagez-la avec vos amis.',
  already: 'C’est déjà fait : vous êtes déjà ami, membre ou invité.',
};

function describe(p: InvitePreview): { title: string; subtitle: string; accept: string } {
  if (p.kind === 'friend') {
    return {
      title: p.inviterName,
      subtitle: 'vous propose de devenir amis sur Amigo',
      accept: 'Devenir amis',
    };
  }
  if (p.kind === 'group') {
    return {
      title: p.group?.name ?? 'Groupe',
      subtitle: `${p.inviterName} vous invite à rejoindre ce groupe · ${p.group?.memberCount ?? 0} membres`,
      accept: 'Rejoindre le groupe',
    };
  }
  return {
    title: p.event?.title ?? 'Sortie',
    subtitle: `${p.inviterName} vous invite${p.event ? ` · ${formatEventWhen(p.event.startsAt)}` : ''}${p.event?.place ? ` · ${p.event.place}` : ''}`,
    accept: 'Rejoindre la sortie',
  };
}

/**
 * Ouverture d'une invitation (lien ou QR code). Aperçu sans effet, puis
 * acceptation explicite. Hors connexion : l'invitation est mémorisée et
 * reprise juste après la connexion.
 */
export default function InviteScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ token: string }>();
  const token = parseInviteToken(params.token);
  const status = useSessionStore((s) => s.status);
  const setPending = usePendingInviteStore((s) => s.setToken);
  const signedIn = status === 'signedIn';
  const preview = useInvitePreview(token ?? '', signedIn && token !== null);
  const accept = useAcceptInvite();

  useEffect(() => {
    if (status === 'signedOut' && token) setPending(token);
  }, [status, token, setPending]);

  const body = () => {
    if (!token) {
      return (
        <EmptyState
          icon="error"
          title="Lien invalide"
          description="Ce lien n’est pas une invitation Amigo."
        />
      );
    }
    if (status === 'loading') return <LoadingState />;
    if (!signedIn) {
      return (
        <EmptyState
          icon="personAdd"
          title="Connectez-vous pour accepter"
          description="Votre invitation est gardée de côté : elle s’ouvrira automatiquement après la connexion ou la création de votre compte."
          actionLabel="Se connecter"
          onAction={() => router.replace('/sign-in')}
        />
      );
    }
    if (preview.isPending) return <LoadingState />;
    if (preview.isError) {
      return (
        <ErrorState
          message={toAppError(preview.error).userMessage}
          onRetry={() => preview.refetch()}
        />
      );
    }
    const p = preview.data;
    if (!p) {
      return (
        <EmptyState
          icon="error"
          title="Invitation introuvable"
          description="Ce lien n’existe pas ou plus."
        />
      );
    }
    const d = describe(p);
    const error = getActionErrorMessage(accept.error);
    return (
      <View style={{ gap: theme.spacing.lg }}>
        <Card style={{ alignItems: 'center', gap: theme.spacing.sm }}>
          {p.kind === 'group' && p.group ? (
            <GroupAvatar
              name={p.group.name}
              color={p.group.color}
              uri={p.group.avatarUrl}
              size={80}
            />
          ) : (
            <Avatar name={p.inviterName} uri={p.inviterAvatarUrl} size={80} />
          )}
          <AppText variant="title" align="center">
            {d.title}
          </AppText>
          <AppText color="textMuted" align="center">
            {d.subtitle}
          </AppText>
        </Card>
        {p.kind !== 'friend' ? (
          <AppText variant="caption" color="textMuted" align="center">
            Rejoindre ne partage pas votre localisation : vous choisissez toujours qui la voit.
          </AppText>
        ) : null}
        {p.status !== 'valid' ? (
          <InlineMessage tone="info" message={STATUS_MESSAGES[p.status]} />
        ) : null}
        {error ? <InlineMessage tone="error" message={error} /> : null}
        {p.status === 'valid' ? (
          <Button
            icon="check"
            label={d.accept}
            loading={accept.isPending}
            onPress={() =>
              accept.mutate(token, {
                onSuccess: (result) => {
                  if (result.kind === 'group' && result.groupId) {
                    router.replace({
                      pathname: '/groups/[groupId]',
                      params: { groupId: result.groupId },
                    });
                  } else if (result.kind === 'event' && result.eventId) {
                    router.replace({
                      pathname: '/events/[eventId]',
                      params: { eventId: result.eventId },
                    });
                  } else {
                    router.replace('/groups/friends');
                  }
                },
              })
            }
          />
        ) : null}
        <Button
          variant="ghost"
          label="Plus tard"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      </View>
    );
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: true, title: 'Invitation' }} />
      {body()}
    </Screen>
  );
}
