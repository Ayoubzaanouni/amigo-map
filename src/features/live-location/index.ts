// API publique de la feature « live-location » (partage de position en direct).
export { BubbleCard } from './components/bubble-card';
export { DURATION_OPTIONS } from './constants';
export {
  liveKeys,
  useActiveShares,
  useLivePositions,
  useMyBubble,
  useStartBubble,
  useStopBubble,
  useStartShare,
  useStopShare,
  useTrackingSync,
} from './hooks/use-live-location';
export {
  requestBackgroundPermission,
  requestForegroundPermission,
  setTrackingTargets,
  startTracking,
  stopTracking,
} from './services/location-tracking';
export { liveLocationRepository } from './repositories/live-location-repository';
export { BUBBLE_HOURS, BUBBLE_RADII, circlePolygon, formatRadius } from './services/bubble';
export { describeBattery, LOW_BATTERY_THRESHOLD } from './services/battery';
export { distanceMeters } from './services/heartbeat';
export { formatShareEnd, isStale, toggleRecipient } from './services/share-time';
export { useTrackingStore } from './tracking-store';
export type {
  ActiveShare,
  BubbleHours,
  BubbleRadius,
  MyBubble,
  LivePosition,
  ShareDuration,
  StartShareInput,
  TrackingMode,
} from './types';
