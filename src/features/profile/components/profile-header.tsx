import { View } from 'react-native';

import { AppText, Avatar } from '@/components/ui';
import { useTheme } from '@/theme';

import { getFullName } from '../services/profile-form';
import type { Profile } from '../types';

/** En-tête de profil : photo, nom, pseudo, bio. */
export function ProfileHeader({ profile }: { profile: Profile }) {
  const theme = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: theme.spacing.sm }}>
      <Avatar name={profile.displayName} uri={profile.avatarUrl} size={96} />
      <AppText variant="title" align="center">
        {getFullName(profile)}
      </AppText>
      <AppText color="textMuted">@{profile.username}</AppText>
      {profile.bio ? (
        <AppText align="center" style={{ maxWidth: 420 }}>
          {profile.bio}
        </AppText>
      ) : null}
    </View>
  );
}
