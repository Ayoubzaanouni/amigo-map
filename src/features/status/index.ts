// API publique de la feature « statut ».
export { StatusBadge } from './components/status-badge';
export {
  statusKeys,
  useClearStatus,
  useMyStatus,
  useSetStatus,
  useStatuses,
} from './hooks/use-status';
export * from './services/status-logic';
export type { MyStatus, SetStatusInput, StatusDuration, UserStatus } from './types';
