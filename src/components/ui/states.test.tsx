import { fireEvent, renderWithProviders, screen } from '@/test-utils/render';

import { EmptyState, ErrorState } from './states';

describe('états d’écran', () => {
  it('ErrorState propose de réessayer', async () => {
    const onRetry = jest.fn();
    await renderWithProviders(<ErrorState message="Connexion impossible" onRetry={onRetry} />);
    expect(screen.getByText('Connexion impossible')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('EmptyState n’affiche pas de bouton sans action', async () => {
    await renderWithProviders(<EmptyState icon="groups" title="Vide" description="Rien ici" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
