import { usePreferencesStore } from './preferences-store';

describe('usePreferencesStore', () => {
  beforeEach(() => usePreferencesStore.setState({ themePreference: 'system' }));

  it('suit le thème du système par défaut', () => {
    expect(usePreferencesStore.getState().themePreference).toBe('system');
  });

  it('enregistre la préférence de thème', () => {
    usePreferencesStore.getState().setThemePreference('dark');
    expect(usePreferencesStore.getState().themePreference).toBe('dark');
  });
});
