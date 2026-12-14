// API publique de la feature « location-history » (historique des positions).
export {
  historyKeys,
  useClearHistory,
  useHistorySettings,
  useLocationHistory,
  useSaveHistorySettings,
} from './hooks/use-location-history';
export * from './services/history';
export type { HistoryPoint, HistorySettings, HistoryStop, RetentionDays } from './types';
