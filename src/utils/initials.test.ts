import { getInitials } from './initials';

describe('getInitials', () => {
  it.each([
    ['Marie Curie', 'MC'],
    ['léa', 'L'],
    ['  jean   paul  sartre ', 'JS'],
    ['', '?'],
    [null, '?'],
    [undefined, '?'],
  ])('%p → %p', (input, expected) => {
    expect(getInitials(input)).toBe(expected);
  });
});
