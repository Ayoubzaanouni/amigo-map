import { describeCheckIn } from './check-in-labels';

describe('check-ins', () => {
  it('décrit un check-in reçu et un check-in envoyé', () => {
    expect(describeCheckIn({ kind: 'arrived', displayName: 'Alice', isMine: false })).toBe(
      '🏁 Alice est bien arrivé·e',
    );
    expect(describeCheckIn({ kind: 'on_my_way', displayName: 'Moi', isMine: true })).toBe(
      '🚶 Vous : je suis en route',
    );
  });
});
