import { router } from 'expo-router';

import { Screen } from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { GroupForm, useCreateGroup } from '@/features/groups';

export default function NewGroupScreen() {
  const createGroup = useCreateGroup();
  return (
    <Screen edges={['bottom']}>
      <GroupForm
        submitLabel="Créer le groupe"
        submitting={createGroup.isPending}
        errorMessage={getActionErrorMessage(createGroup.error)}
        onSubmit={(input) =>
          createGroup.mutate(input, {
            onSuccess: (groupId) =>
              router.replace({ pathname: '/groups/[groupId]', params: { groupId } }),
          })
        }
      />
    </Screen>
  );
}
