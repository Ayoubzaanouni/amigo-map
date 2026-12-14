import { NativeTabs } from 'expo-router/native-tabs';

import { useTotalUnread } from '@/features/chat';
import { useGeofenceSync } from '@/features/saved-places';
import { useRealtimeSync } from '@/hooks/use-realtime-sync';
import { useTheme } from '@/theme';

/** Navigation principale : Carte, Groupes, Sorties, Messages, Profil. */
export default function TabsLayout() {
  const theme = useTheme();
  const unread = useTotalUnread();
  // Alertes de lieux : surveillance alignée sur les lieux enregistrés.
  useGeofenceSync();
  // Un seul jeu de canaux temps réel pour toute l'app.
  useRealtimeSync();

  return (
    // Toutes les couleurs sont explicites : sinon les onglets non sélectionnés
    // prennent celles du système (blanc en mode sombre) et deviennent
    // invisibles quand l'app est en thème clair.
    <NativeTabs
      backgroundColor={theme.colors.surface}
      indicatorColor={theme.colors.primaryMuted}
      tintColor={theme.colors.primary}
      iconColor={{ default: theme.colors.textMuted, selected: theme.colors.primary }}
      labelStyle={{
        default: { color: theme.colors.textMuted },
        selected: { color: theme.colors.primary, fontWeight: '600' },
      }}
      badgeBackgroundColor={theme.colors.danger}
      blurEffect={
        theme.scheme === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'
      }>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Carte</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="groups">
        <NativeTabs.Trigger.Label>Groupes</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'person.3', selected: 'person.3.fill' }}
          md="groups"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="events">
        <NativeTabs.Trigger.Label>Sorties</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="messages">
        <NativeTabs.Trigger.Label>Messages</NativeTabs.Trigger.Label>
        {unread > 0 ? (
          <NativeTabs.Trigger.Badge>
            {unread > 99 ? '99+' : String(unread)}
          </NativeTabs.Trigger.Badge>
        ) : null}
        <NativeTabs.Trigger.Icon
          sf={{
            default: 'bubble.left.and.bubble.right',
            selected: 'bubble.left.and.bubble.right.fill',
          }}
          md="forum"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profil</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }}
          md="person"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
