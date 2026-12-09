import type { ProfileFormValues } from '../schemas/profile-schemas';
import type { Profile, ProfileUpdate } from '../types';

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Valeurs initiales du formulaire à partir du profil. */
export function profileToFormValues(profile: Profile): ProfileFormValues {
  return {
    displayName: profile.displayName,
    username: profile.username,
    firstName: profile.firstName ?? '',
    lastName: profile.lastName ?? '',
    bio: profile.bio ?? '',
    visibility: profile.visibility,
  };
}

/** Données à envoyer au serveur : champs vides → null, espaces supprimés. */
export function formValuesToUpdate(values: ProfileFormValues): ProfileUpdate {
  return {
    displayName: values.displayName.trim(),
    username: values.username.trim(),
    firstName: emptyToNull(values.firstName),
    lastName: emptyToNull(values.lastName),
    bio: emptyToNull(values.bio),
    visibility: values.visibility,
  };
}

/** Nom complet si renseigné, sinon nom d'affichage. */
export function getFullName(profile: Pick<Profile, 'firstName' | 'lastName' | 'displayName'>) {
  const full = [profile.firstName, profile.lastName].filter(Boolean).join(' ');
  return full || profile.displayName;
}
