import { fireEvent, renderWithProviders, screen } from '@/test-utils/render';

import { Button } from './button';

describe('<Button />', () => {
  it('déclenche onPress', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button label="Valider" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Valider' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('est désactivé et signale le chargement', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button label="Envoyer" loading onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Envoyer' });
    expect(button).toBeDisabled();
    expect(screen.getByTestId('button-loading')).toBeTruthy();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});
