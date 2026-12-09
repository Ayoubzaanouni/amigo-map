import { Image } from 'expo-image';
import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { getInitials } from '@/utils/initials';

export interface GroupAvatarProps {
  name: string;
  color: string;
  uri?: string | null;
  size?: number;
}

/** Image du groupe, ou pastille de sa couleur avec ses initiales. */
export function GroupAvatar({ name, color, uri, size = 48 }: GroupAvatarProps) {
  const shape = { width: size, height: size, borderRadius: size * 0.3 };
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[shape, { borderWidth: 2, borderColor: color }]}
        contentFit="cover"
        accessibilityLabel={`Image du groupe ${name}`}
      />
    );
  }
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Groupe ${name}`}
      style={[shape, { backgroundColor: color, alignItems: 'center', justifyContent: 'center' }]}>
      <AppText variant="bodyStrong" style={{ color: '#FFFFFF', fontSize: size * 0.36 }}>
        {getInitials(name)}
      </AppText>
    </View>
  );
}
