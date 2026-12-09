export type ProfileVisibility = 'private' | 'public';

/** Profil tel que manipulé par l'application. */
export interface Profile {
  id: string;
  username: string;
  displayName: string;
  firstName: string | null;
  lastName: string | null;
  bio: string | null;
  avatarPath: string | null;
  avatarUrl: string | null;
  visibility: ProfileVisibility;
}

/** Champs modifiables par l'utilisateur. */
export interface ProfileUpdate {
  username: string;
  displayName: string;
  firstName: string | null;
  lastName: string | null;
  bio: string | null;
  visibility: ProfileVisibility;
}
