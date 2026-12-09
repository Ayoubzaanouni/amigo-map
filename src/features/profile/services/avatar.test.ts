import { buildAvatarPath } from './avatar';

describe('buildAvatarPath', () => {
  it('range l’avatar dans le dossier de l’utilisateur (exigé par la RLS Storage)', () => {
    expect(buildAvatarPath('user-1', 'abc')).toBe('user-1/abc.jpg');
  });
});
