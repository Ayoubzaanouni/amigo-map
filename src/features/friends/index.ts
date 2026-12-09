// API publique de la feature « friends ».
export { PersonSearch } from './components/person-search';
export {
  friendKeys,
  useFindPerson,
  useFriendships,
  useRemoveFriendship,
  useRespondFriendRequest,
  useSendFriendRequest,
} from './hooks/use-friends';
export type { Friendship, FriendshipDirection, PersonSummary } from './types';
