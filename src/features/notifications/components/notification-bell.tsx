import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { useTheme } from '@/theme';

import { useUnreadCount } from '../hooks/use-notifications';

/** Cloche avec le nombre de notifications non lues ; ouvre le centre de notifications. */
export function NotificationBell() {
  const theme = useTheme();
  const unread = useUnreadCount();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `Notifications, ${unread} non lues` : 'Notifications'}
      hitSlop={10}
      onPress={() => router.push('/notifications')}>
      <Icon name="notifications" size={22} color="primary" />
      {unread > 0 ? (
        <View
          style={{
            position: 'absolute',
            top: -6,
            right: -8,
            minWidth: 18,
            height: 18,
            borderRadius: 9,
            paddingHorizontal: 4,
            backgroundColor: theme.colors.danger,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <AppText variant="caption" style={{ color: '#FFFFFF', fontSize: 11, lineHeight: 14 }}>
            {unread > 99 ? '99+' : unread}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}
