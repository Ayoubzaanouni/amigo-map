import { isAudienceEmpty, toggleId } from './components/audience-picker';

jest.mock('@/features/friends', () => ({}));
jest.mock('@/features/groups', () => ({}));
jest.mock('@/features/auth', () => ({}));

describe('audience', () => {
  it('détecte une audience vide', () => {
    expect(isAudienceEmpty({ mode: 'people', recipientIds: [] })).toBe(true);
    expect(isAudienceEmpty({ mode: 'people', recipientIds: ['a'] })).toBe(false);
    expect(isAudienceEmpty({ mode: 'group', groupId: null })).toBe(true);
    expect(isAudienceEmpty({ mode: 'group', groupId: 'g' })).toBe(false);
  });

  it('ajoute ou retire une personne', () => {
    expect(toggleId(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleId(['a', 'b'], 'a')).toEqual(['b']);
  });
});
