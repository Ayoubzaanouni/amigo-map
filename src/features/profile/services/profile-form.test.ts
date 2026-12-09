import { profileFormSchema } from '../schemas/profile-schemas';
import type { Profile } from '../types';
import { formValuesToUpdate, getFullName, profileToFormValues } from './profile-form';

const profile: Profile = {
  id: 'u1',
  username: 'lea',
  displayName: 'Léa',
  firstName: null,
  lastName: null,
  bio: null,
  avatarPath: null,
  avatarUrl: null,
  visibility: 'private',
};

describe('formulaire de profil', () => {
  it('pré-remplit les champs vides par des chaînes vides', () => {
    expect(profileToFormValues(profile)).toEqual({
      displayName: 'Léa',
      username: 'lea',
      firstName: '',
      lastName: '',
      bio: '',
      visibility: 'private',
    });
  });

  it('convertit les champs vides en null et supprime les espaces', () => {
    expect(
      formValuesToUpdate({
        displayName: ' Léa ',
        username: ' lea ',
        firstName: '  ',
        lastName: 'Martin ',
        bio: '',
        visibility: 'public',
      }),
    ).toEqual({
      displayName: 'Léa',
      username: 'lea',
      firstName: null,
      lastName: 'Martin',
      bio: null,
      visibility: 'public',
    });
  });

  it('limite la description à 160 caractères', () => {
    const values = { ...profileToFormValues(profile), bio: 'x'.repeat(161) };
    expect(profileFormSchema.safeParse(values).success).toBe(false);
  });

  it('affiche le nom complet ou, à défaut, le nom affiché', () => {
    expect(getFullName(profile)).toBe('Léa');
    expect(getFullName({ ...profile, firstName: 'Léa', lastName: 'Martin' })).toBe('Léa Martin');
  });
});
