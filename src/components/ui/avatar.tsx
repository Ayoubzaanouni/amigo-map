import { Image } from 'expo-image';
import { View } from 'react-native';

import { useTheme } from '@/theme';
import { getInitials } from '@/utils/initials';

import { AppText } from './app-text';

export interface AvatarProps {
  name: string | null | undefined;
  uri?: string | null;
  size?: number;
}

/** Photo de profil ronde, avec repli sur les initiales. */
export function Avatar({ name, uri, size = 48 }: AvatarProps) {
  const theme = useTheme();
  const shape = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={shape}
        contentFit="cover"
        transition={150}
        accessibilityLabel={name ? `Photo de ${name}` : 'Photo de profil'}
      />
    );
  }

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={name ? `Avatar de ${name}` : 'Avatar'}
      style={[
        shape,
        {
          backgroundColor: theme.colors.primaryMuted,
          alignItems: 'center',
          justifyContent: 'center',
        },
      ]}>
      <AppText
        variant="bodyStrong"
        color="primary"
        style={{ fontSize: size * 0.38, lineHeight: size * 0.46 }}>
        {getInitials(name)}
      </AppText>
    </View>
  );
}
