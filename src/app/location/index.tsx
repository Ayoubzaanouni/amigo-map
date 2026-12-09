import { Link, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  ActionSheet,
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  ErrorState,
  InlineMessage,
  ListItem,
  LoadingState,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { getActionErrorMessage } from '@/features/auth';
import { GroupAvatar } from '@/features/groups';
import {
  PRECISION_LABELS,
  useClearPreciseAddress,
  useDeleteMyLocation,
  useLocationGrants,
  useMyLocation,
  useRemoveGrant,
  useUpdateGrant,
  type LocationGrant,
} from '@/features/locations';
import { useTheme } from '@/theme';
import { confirm } from '@/utils/confirm';

export default function MyLocationScreen() {
  const theme = useTheme();
  const location = useMyLocation();
  const grants = useLocationGrants();
  const clearAddress = useClearPreciseAddress();
  const deleteLocation = useDeleteMyLocation();
  const updateGrant = useUpdateGrant();
  const removeGrant = useRemoveGrant();
  const [selected, setSelected] = useState<LocationGrant | null>(null);
  const error = [clearAddress, deleteLocation, updateGrant, removeGrant]
    .map((m) => getActionErrorMessage(m.error))
    .find(Boolean);

  if (location.isPending) {
    return <LoadingState />;
  }
  if (location.isError) {
    return (
      <ErrorState
        message={toAppError(location.error).userMessage}
        onRetry={() => location.refetch()}
      />
    );
  }
  const loc = location.data;

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        {error ? <InlineMessage tone="error" message={error} /> : null}

        <SectionHeader title="Mon lieu de résidence" />
        <Card>
          {loc ? (
            <>
              <ListItem
                title={loc.city}
                subtitle={[loc.region, loc.country].filter(Boolean).join(', ')}
                trailing={<Badge label="Ville" />}
                chevron
                onPress={() => router.push('/location/city')}
              />
              {loc.addressLine ? (
                <ListItem
                  title={loc.addressLine}
                  subtitle="Adresse précise"
                  trailing={
                    <Button
                      variant="ghost"
                      label="Retirer"
                      fullWidth={false}
                      onPress={() => clearAddress.mutate()}
                    />
                  }
                />
              ) : (
                <Link href="/location/address" asChild>
                  <Button
                    variant="secondary"
                    icon="pin"
                    label="Ajouter une adresse précise (facultatif)"
                  />
                </Link>
              )}
            </>
          ) : (
            <>
              <AppText color="textMuted">Vous n’avez pas encore indiqué votre ville.</AppText>
              <Link href="/location/city" asChild>
                <Button icon="location" label="Choisir ma ville" />
              </Link>
            </>
          )}
        </Card>

        <SectionHeader
          title="Qui peut voir ma localisation"
          action={
            loc ? (
              <Link href="/location/share" asChild>
                <Button variant="ghost" icon="add" label="Ajouter" fullWidth={false} />
              </Link>
            ) : undefined
          }
        />
        {grants.isPending ? (
          <LoadingState />
        ) : (grants.data ?? []).length === 0 ? (
          <Card>
            <AppText variant="bodyStrong">Personne</AppText>
            <AppText color="textMuted">
              Votre localisation est privée. Être ami ou membre d’un groupe ne suffit pas : vous
              choisissez explicitement chaque personne ou groupe, et le niveau de précision.
            </AppText>
          </Card>
        ) : (
          <Card>
            {(grants.data ?? []).map((grant) => (
              <ListItem
                key={grant.id}
                title={grant.label}
                subtitle={grant.granteeGroupId ? 'Groupe · membres actuels et futurs' : 'Personne'}
                leading={
                  grant.granteeGroupId ? (
                    <GroupAvatar
                      name={grant.label}
                      color={grant.color ?? theme.colors.primary}
                      uri={grant.avatarUrl}
                      size={40}
                    />
                  ) : (
                    <Avatar name={grant.label} uri={grant.avatarUrl} size={40} />
                  )
                }
                trailing={
                  <Badge
                    label={PRECISION_LABELS[grant.precision]}
                    tone={grant.precision === 'precise' ? 'primary' : 'neutral'}
                  />
                }
                onPress={() => setSelected(grant)}
                accessibilityHint="Modifier ou révoquer cette autorisation"
              />
            ))}
          </Card>
        )}
        <AppText variant="caption" color="textMuted">
          Une révocation prend effet immédiatement. Si un membre quitte un groupe autorisé, il perd
          l’accès.
        </AppText>

        {loc ? (
          <Button
            variant="danger"
            icon="locationOff"
            label="Supprimer ma localisation"
            loading={deleteLocation.isPending}
            onPress={async () => {
              if (
                await confirm({
                  title: 'Supprimer votre localisation ?',
                  message:
                    'Plus personne ne verra votre ville ni votre adresse. Vos autorisations sont conservées.',
                  confirmLabel: 'Supprimer',
                  destructive: true,
                })
              ) {
                deleteLocation.mutate();
              }
            }}
          />
        ) : null}
      </View>

      <ActionSheet
        visible={selected !== null}
        title={selected?.label}
        onClose={() => setSelected(null)}
        actions={
          selected
            ? [
                selected.precision === 'city'
                  ? {
                      label: 'Autoriser l’adresse précise',
                      onPress: () =>
                        updateGrant.mutate({ grantId: selected.id, precision: 'precise' }),
                    }
                  : {
                      label: 'Limiter à la ville',
                      onPress: () =>
                        updateGrant.mutate({ grantId: selected.id, precision: 'city' }),
                    },
                {
                  label: 'Révoquer l’accès',
                  destructive: true,
                  onPress: () => removeGrant.mutate(selected.id),
                },
              ]
            : []
        }
      />
    </Screen>
  );
}
