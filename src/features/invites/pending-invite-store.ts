import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface PendingInviteState {
  /** Invitation ouverte avant connexion : reprise juste après la connexion. */
  token: string | null;
  setToken: (token: string | null) => void;
}

export const usePendingInviteStore = create<PendingInviteState>()(
  persist((set) => ({ token: null, setToken: (token) => set({ token }) }), {
    name: 'amigo.pending-invite',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);
