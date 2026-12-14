// API publique de la feature « live-location » (partage de position en direct).
export { DURATION_OPTIONS } from './constants';
export {
  liveKeys,
  useActiveShares,
  useLivePositions,
  useStartShare,
  useStopShare,
  useTrackingSync,
} from './hooks/use-live-location';
export {
  requestBackgroundPermission,
  requestForegroundPermission,
  startTracking,
  stopTracking,
} from './services/location-tracking';
export { liveLocationRepository } from './repositories/live-location-repository';
export { describeBattery, LOW_BATTERY_THRESHOLD } from './services/battery';
export { formatShareEnd, isStale, toggleRecipient } from './services/share-time';
export { useTrackingStore } from './tracking-store';
export type {
  ActiveShare,
  LivePosition,
  ShareDuration,
  StartShareInput,
  TrackingMode,
} from './types';
