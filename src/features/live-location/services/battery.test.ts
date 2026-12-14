import { describeBattery } from './battery';

describe('batterie', () => {
  it('décrit le niveau', () => {
    expect(describeBattery(54, false)).toEqual({ label: 'Batterie 54 %', low: false });
    expect(describeBattery(15, false)).toEqual({ label: 'Batterie 15 %', low: true });
    expect(describeBattery(10, true)).toEqual({ label: 'En charge · 10 %', low: false });
  });

  it('ignore une valeur inconnue ou invalide', () => {
    expect(describeBattery(null, null)).toBeNull();
    expect(describeBattery(-1, false)).toBeNull();
  });
});
