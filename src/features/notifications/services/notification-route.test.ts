import { routeForNotification } from './notification-route';

describe('routeForNotification', () => {
  it.each([
    [
      { conversationId: 'c1', eventId: 'e1' },
      { pathname: '/messages/[conversationId]', params: { conversationId: 'c1' } },
    ],
    [
      { eventId: 'e1', expenses: true },
      { pathname: '/events/[eventId]/expenses', params: { eventId: 'e1' } },
    ],
    [{ sosId: 's1' }, '/sos-alerts'],
    [{ route: 'safety' }, '/safety'],
    [{ route: 'status', userId: 'u1' }, '/status'],
    [{ route: 'friends', userId: 'u1' }, '/groups/friends'],
    [{ route: 'live-share' }, '/live-share'],
    [{ route: 'trip', tripId: 't1', userId: 'u1' }, '/trip'],
    [{ route: 'place-alerts' }, '/places'],
    [{ checkInId: 'c1' }, '/check-ins'],
    [{ checkInRequestFrom: 'u1' }, { pathname: '/check-in', params: { to: 'u1' } }],
    [{ eventId: 'e1' }, { pathname: '/events/[eventId]', params: { eventId: 'e1' } }],
    [{ groupId: 'g1', invitationId: 'i1' }, '/groups'],
    [{ groupId: 'g1' }, { pathname: '/groups/[groupId]', params: { groupId: 'g1' } }],
    [{ route: 'map' }, '/'],
    [{}, null],
    [null, null],
    [{ eventId: 42 }, null],
  ])('%p → %p', (data, expected) => {
    expect(routeForNotification(data as Record<string, unknown> | null)).toEqual(expected);
  });
});
