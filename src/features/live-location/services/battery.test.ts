import { describeBattery } from './battery';

describe('batterie', () => {
  it('décrit le niveau', () => {
    expect(describeBattery(54, false)).toEqual({ label: '🔋 54 %', low: false });
    expect(describeBattery(15, false)).toEqual({ label: '🪫 15 %', low: true });
    expect(describeBattery(10, true)).toEqual({ label: '⚡ 10 % · en charge', low: false });
  });

  it('ignore une valeur inconnue ou invalide', () => {
    expect(describeBattery(null, null)).toBeNull();
    expect(describeBattery(-1, false)).toBeNull();
  });
});
