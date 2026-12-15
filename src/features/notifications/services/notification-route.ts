import type { Href } from 'expo-router';

/**
 * Écran à ouvrir quand on touche une notification (dans l'app ou push).
 * Fonction pure : testée unitairement.
 */
export function routeForNotification(
  data: Record<string, unknown> | null | undefined,
): Href | null {
  if (!data) return null;
  const str = (key: string) => (typeof data[key] === 'string' ? (data[key] as string) : null);
  const conversationId = str('conversationId');
  if (conversationId) {
    return { pathname: '/messages/[conversationId]', params: { conversationId } };
  }
  if (str('sosId')) {
    return '/sos-alerts';
  }
  if (str('route') === 'place-alerts') {
    return '/places';
  }
  if (str('route') === 'trip') {
    return '/trip';
  }
  if (str('route') === 'live-share') {
    return '/live-share';
  }
  if (str('route') === 'status') {
    return '/status';
  }
  if (str('route') === 'friends') {
    return '/groups/friends';
  }
  if (str('route') === 'safety') {
    return '/safety';
  }
  if (str('checkInId')) {
    return '/check-ins';
  }
  const askedBy = str('checkInRequestFrom');
  if (askedBy) {
    return { pathname: '/check-in', params: { to: askedBy } };
  }
  const eventId = str('eventId');
  if (eventId && data.expenses === true) {
    return { pathname: '/events/[eventId]/expenses', params: { eventId } };
  }
  if (eventId) {
    return { pathname: '/events/[eventId]', params: { eventId } };
  }
  if (str('invitationId')) {
    return '/groups';
  }
  const groupId = str('groupId');
  if (groupId) {
    return { pathname: '/groups/[groupId]', params: { groupId } };
  }
  if (str('route') === 'map') {
    return '/';
  }
  return null;
}
