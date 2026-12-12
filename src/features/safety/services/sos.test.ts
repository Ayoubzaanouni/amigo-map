import { activeReceivedAlerts } from './sos';

describe('SOS', () => {
  it('ne garde que les alertes reçues encore actives', () => {
    const alerts = [
      { id: '1', isMine: true, resolvedAt: null },
      { id: '2', isMine: false, resolvedAt: null },
      { id: '3', isMine: false, resolvedAt: '2026-12-12T10:00:00Z' },
    ];
    expect(activeReceivedAlerts(alerts).map((a) => a.id)).toEqual(['2']);
  });
});
