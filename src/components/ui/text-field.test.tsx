import { fireEvent, renderWithProviders, screen } from '@/test-utils/render';

import { TextField } from './text-field';

describe('<TextField />', () => {
  it('affiche le message d’erreur', async () => {
    await renderWithProviders(<TextField label="E-mail" error="E-mail invalide" />);
    expect(screen.getByText('E-mail invalide')).toBeTruthy();
  });

  it('transmet la saisie', async () => {
    const onChangeText = jest.fn();
    await renderWithProviders(<TextField label="Pseudo" onChangeText={onChangeText} />);
    await fireEvent.changeText(screen.getByLabelText('Pseudo'), 'lea');
    expect(onChangeText).toHaveBeenCalledWith('lea');
  });

  it('permet de révéler un mot de passe', async () => {
    await renderWithProviders(<TextField label="Mot de passe" revealable />);
    expect(screen.getByLabelText('Mot de passe')).toHaveProp('secureTextEntry', true);
    await fireEvent.press(screen.getByRole('button', { name: 'Afficher le mot de passe' }));
    expect(screen.getByLabelText('Mot de passe')).toHaveProp('secureTextEntry', false);
  });
});
