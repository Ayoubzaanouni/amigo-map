import { buildImagePath } from './images';

describe('buildImagePath', () => {
  it('range l’image dans le dossier du propriétaire (exigé par la RLS Storage)', () => {
    expect(buildImagePath('user-1', 'abc')).toBe('user-1/abc.jpg');
  });
});
