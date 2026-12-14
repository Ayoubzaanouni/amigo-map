import { queryRootsForNotification } from './notification-refresh';

describe('rafraîchissement déclenché par une notification', () => {
  it.each([
    ['trip', [['trips'], ['live']]],
    ['sos', [['safety'], ['live']]],
    ['friend_status', [['status']]],
    ['location_lost', [['live']]],
    ['expense_added', [['expenses']]],
    ['event_updated', [['events'], ['event-items']]],
    ['chat_message', []],
    [null, []],
  ])('%s', (type, roots) => {
    expect(queryRootsForNotification(type)).toEqual(roots);
  });
});
