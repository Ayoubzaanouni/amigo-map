import { render, type RenderOptions } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { AppThemeProvider } from '@/theme';

/** Rendu de test avec les providers de l'application (thème). */
export function renderWithProviders(ui: ReactElement, options?: RenderOptions) {
  return render(<AppThemeProvider>{ui}</AppThemeProvider>, options);
}

export * from '@testing-library/react-native';
