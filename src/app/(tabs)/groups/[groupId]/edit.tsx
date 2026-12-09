import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Button, EmptyState, InlineMessage, LoadingState, Screen } from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import {
  GroupAvatar,
  GroupForm,
  useChangeGroupImage,
  useMyGroup,
  useUpdateGroup,
} from '@/features/groups';
import { useTheme } from '@/theme';

export default function EditGroupScreen() {
  const theme = useTheme();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const group = useMyGroup(groupId);
  const updateGroup = useUpdateGroup(groupId);
  const changeImage = useChangeGroupImage(groupId);

  if (group.isPending) {
    return <LoadingState />;
  }
  if (!group.data) {
    return (
      <Screen scroll={false} edges={['bottom']}>
        <EmptyState
          icon="groups"
          title="Groupe introuvable"
          description="Ce groupe n’existe plus ou vous n’en faites plus partie."
        />
      </Screen>
    );
  }
  const imageError = getActionErrorMessage(changeImage.error);

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.xl }}>
        <View style={{ alignItems: 'center', gap: theme.spacing.sm }}>
          <GroupAvatar
            name={group.data.name}
            color={group.data.color}
            uri={group.data.avatarUrl}
            size={96}
          />
          <Button
            variant="secondary"
            icon="camera"
            fullWidth={false}
            label={group.data.avatarUrl ? 'Changer l’image' : 'Ajouter une image'}
            loading={changeImage.isPending}
            onPress={() => changeImage.mutate(group.data?.avatarPath ?? null)}
          />
          {imageError ? <InlineMessage tone="error" message={imageError} /> : null}
        </View>
        <GroupForm
          initialValues={{
            name: group.data.name,
            description: group.data.description ?? '',
            color: group.data.color,
          }}
          submitLabel="Enregistrer"
          submitting={updateGroup.isPending}
          errorMessage={getActionErrorMessage(updateGroup.error)}
          onSubmit={(input) => updateGroup.mutate(input, { onSuccess: () => router.back() })}
        />
      </View>
    </Screen>
  );
}
