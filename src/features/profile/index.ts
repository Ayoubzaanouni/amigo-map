// API publique de la feature « profile ».
export { AvatarEditor } from './components/avatar-editor';
export { ProfileHeader } from './components/profile-header';
export {
  profileKeys,
  useChangeAvatar,
  useMyProfile,
  useRemoveAvatar,
  useUpdateProfile,
} from './hooks/use-profile';
export { profileFormSchema, type ProfileFormValues } from './schemas/profile-schemas';
export { formValuesToUpdate, getFullName, profileToFormValues } from './services/profile-form';
export type { Profile, ProfileUpdate, ProfileVisibility } from './types';
