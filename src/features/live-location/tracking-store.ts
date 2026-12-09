import { create } from 'zustand';

import type { TrackingMode } from './types';

interface TrackingState {
  mode: TrackingMode;
  lastSentAt: string | null;
  lastError: string | null;
  set: (patch: Partial<Omit<TrackingState, 'set'>>) => void;
}

/** État du suivi de position sur cet appareil (mémoire uniquement). */
export const useTrackingStore = create<TrackingState>()((set) => ({
  mode: 'off',
  lastSentAt: null,
  lastError: null,
  set: (patch) => set(patch),
}));
