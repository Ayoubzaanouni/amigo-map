import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Préférence d'apparence : suivre le système ou forcer un thème. */
export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

interface PreferencesState {
  themePreference: ThemePreference;
  setThemePreference: (preference: ThemePreference) => void;
  /** Astuces que l'utilisateur a choisi de masquer (clés stables). */
  dismissedHints: string[];
  dismissHint: (key: string) => void;
  /** Dernière vérification des mises à jour (ms) et version proposée refusée. */
  lastUpdateCheckAt: number | null;
  setLastUpdateCheckAt: (at: number) => void;
  dismissedUpdateVersion: string | null;
  setDismissedUpdateVersion: (version: string) => void;
  /** Alertes de lieux actives sur CE téléphone (géorepérage). */
  placeAlertsEnabled: boolean;
  setPlaceAlertsEnabled: (enabled: boolean) => void;
}

/**
 * Préférences locales à l'appareil (non sensibles), persistées dans AsyncStorage.
 * Les préférences liées au compte (confidentialité, notifications) sont stockées
 * côté serveur, pas ici.
 */
export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      themePreference: 'system',
      setThemePreference: (themePreference) => set({ themePreference }),
      dismissedHints: [],
      dismissHint: (key) =>
        set((state) => ({
          dismissedHints: state.dismissedHints.includes(key)
            ? state.dismissedHints
            : [...state.dismissedHints, key],
        })),
      lastUpdateCheckAt: null,
      setLastUpdateCheckAt: (lastUpdateCheckAt) => set({ lastUpdateCheckAt }),
      dismissedUpdateVersion: null,
      setDismissedUpdateVersion: (dismissedUpdateVersion) => set({ dismissedUpdateVersion }),
      placeAlertsEnabled: false,
      setPlaceAlertsEnabled: (placeAlertsEnabled) => set({ placeAlertsEnabled }),
    }),
    {
      name: 'amigo.preferences',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
