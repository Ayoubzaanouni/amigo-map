// API publique de la feature « moderation » (signaler, bloquer).
export { ReportSheet } from './components/report-sheet';
export { REPORT_REASONS } from './constants';
export {
  moderationKeys,
  useBlockedUsers,
  useBlockUser,
  useReportUser,
  useUnblockUser,
} from './hooks/use-moderation';
export { useModerationActions } from './hooks/use-moderation-actions';
export type { BlockedUser, ModerationTarget, ReportReason } from './types';
