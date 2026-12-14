import { describeCheckIn } from './check-in-labels';

describe('check-ins', () => {
  it('décrit un check-in reçu et un check-in envoyé', () => {
    expect(describeCheckIn({ kind: 'arrived', displayName: 'Alice', isMine: false })).toBe(
      'Alice vient d’arriver',
    );
    expect(describeCheckIn({ kind: 'on_my_way', displayName: 'Moi', isMine: true })).toBe(
      'Vous : je suis en route',
    );
  });
});
