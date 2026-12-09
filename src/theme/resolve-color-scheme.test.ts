import { resolveColorScheme } from './resolve-color-scheme';

describe('resolveColorScheme', () => {
  it('force le thème choisi par l’utilisateur', () => {
    expect(resolveColorScheme('dark', 'light')).toBe('dark');
    expect(resolveColorScheme('light', 'dark')).toBe('light');
  });

  it('suit le thème du système en mode « system »', () => {
    expect(resolveColorScheme('system', 'dark')).toBe('dark');
    expect(resolveColorScheme('system', 'light')).toBe('light');
  });

  it('se replie sur le thème clair si le système ne renvoie rien', () => {
    expect(resolveColorScheme('system', null)).toBe('light');
    expect(resolveColorScheme('system', undefined)).toBe('light');
  });
});
