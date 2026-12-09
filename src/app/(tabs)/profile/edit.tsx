import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { FormTextField } from '@/components/form/form-text-field';
import {
  AppText,
  Button,
  ErrorState,
  InlineMessage,
  LoadingState,
  Screen,
  SegmentedControl,
  type SegmentedOption,
} from '@/components/ui';
import { toAppError } from '@/errors';
import { getActionErrorMessage } from '@/features/auth';
import {
  AvatarEditor,
  formValuesToUpdate,
  profileFormSchema,
  profileToFormValues,
  useMyProfile,
  useUpdateProfile,
  type Profile,
  type ProfileFormValues,
  type ProfileVisibility,
} from '@/features/profile';
import { useTheme } from '@/theme';

const VISIBILITY_OPTIONS: readonly SegmentedOption<ProfileVisibility>[] = [
  { value: 'private', label: 'Privé' },
  { value: 'public', label: 'Public' },
];

function EditProfileForm({ profile }: { profile: Profile }) {
  const theme = useTheme();
  const updateProfile = useUpdateProfile();
  const { control, handleSubmit } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: profileToFormValues(profile),
  });
  const visibility = useWatch({ control, name: 'visibility' });
  const onSubmit = () =>
    void handleSubmit((values) =>
      updateProfile.mutate(formValuesToUpdate(values), { onSuccess: () => router.back() }),
    )();
  const errorMessage = getActionErrorMessage(updateProfile.error);

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <AvatarEditor profile={profile} />
      <FormTextField control={control} name="displayName" label="Nom affiché" />
      <FormTextField
        control={control}
        name="username"
        label="Pseudo"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
        <View style={{ flex: 1 }}>
          <FormTextField
            control={control}
            name="firstName"
            label="Prénom"
            textContentType="givenName"
          />
        </View>
        <View style={{ flex: 1 }}>
          <FormTextField
            control={control}
            name="lastName"
            label="Nom"
            textContentType="familyName"
          />
        </View>
      </View>
      <FormTextField
        control={control}
        name="bio"
        label="Description"
        helper="160 caractères maximum."
        multiline
        maxLength={160}
        style={{ minHeight: 72, textAlignVertical: 'top' }}
      />
      <View style={{ gap: theme.spacing.xs }}>
        <AppText variant="label" color="textMuted">
          Visibilité du profil
        </AppText>
        <Controller
          control={control}
          name="visibility"
          render={({ field }) => (
            <SegmentedControl
              accessibilityLabel="Visibilité du profil"
              options={VISIBILITY_OPTIONS}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        <AppText variant="caption" color="textMuted">
          {visibility === 'private'
            ? 'Seules vos relations (amis, membres de vos groupes) voient votre profil complet. Les autres peuvent seulement vous trouver par votre pseudo exact pour vous inviter.'
            : 'Tout utilisateur connecté peut voir votre profil complet.'}{' '}
          Dans les deux cas, votre localisation reste privée.
        </AppText>
      </View>
      {errorMessage ? <InlineMessage tone="error" message={errorMessage} /> : null}
      <Button label="Enregistrer" loading={updateProfile.isPending} onPress={onSubmit} />
    </View>
  );
}

export default function EditProfileScreen() {
  const profile = useMyProfile();
  return (
    <Screen edges={['bottom']}>
      {profile.isPending ? (
        <LoadingState />
      ) : profile.isError ? (
        <ErrorState
          message={toAppError(profile.error).userMessage}
          onRetry={() => profile.refetch()}
        />
      ) : (
        <EditProfileForm profile={profile.data} />
      )}
    </Screen>
  );
}
