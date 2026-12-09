import { fireEvent, renderWithProviders, screen } from '@/test-utils/render';

import { SegmentedControl } from './segmented-control';

describe('<SegmentedControl />', () => {
  it('indique l’option sélectionnée et notifie le changement', async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <SegmentedControl
        accessibilityLabel="Thème"
        options={[
          { value: 'light', label: 'Clair' },
          { value: 'dark', label: 'Sombre' },
        ]}
        value="light"
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Clair' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Sombre' }));
    expect(onChange).toHaveBeenCalledWith('dark');
  });
});
