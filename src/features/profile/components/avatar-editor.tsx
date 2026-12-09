import { View } from 'react-native';

import { Avatar, Button, InlineMessage } from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { useTheme } from '@/theme';

import { useChangeAvatar, useRemoveAvatar } from '../hooks/use-profile';
import type { Profile } from '../types';

/** Photo de profil avec actions « Changer » et « Supprimer ». */
export function AvatarEditor({ profile }: { profile: Profile }) {
  const theme = useTheme();
  const changeAvatar = useChangeAvatar();
  const removeAvatar = useRemoveAvatar();
  const errorMessage =
    getActionErrorMessage(changeAvatar.error) ?? getActionErrorMessage(removeAvatar.error);
  const busy = changeAvatar.isPending || removeAvatar.isPending;

  return (
    <View style={{ alignItems: 'center', gap: theme.spacing.md }}>
      <Avatar name={profile.displayName} uri={profile.avatarUrl} size={112} />
      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
        <Button
          variant="secondary"
          icon="camera"
          label={profile.avatarUrl ? 'Changer la photo' : 'Ajouter une photo'}
          fullWidth={false}
          loading={changeAvatar.isPending}
          disabled={busy}
          onPress={() => changeAvatar.mutate()}
        />
        {profile.avatarUrl ? (
          <Button
            variant="ghost"
            icon="delete"
            label="Supprimer"
            fullWidth={false}
            loading={removeAvatar.isPending}
            disabled={busy}
            onPress={() => removeAvatar.mutate()}
          />
        ) : null}
      </View>
      {errorMessage ? <InlineMessage tone="error" message={errorMessage} /> : null}
    </View>
  );
}
