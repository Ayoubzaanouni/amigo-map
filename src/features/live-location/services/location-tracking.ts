import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { AppError, toAppError } from '@/errors';

import { TRACKING_OPTIONS } from '../constants';
import { liveLocationRepository } from '../repositories/live-location-repository';
import { shouldSendPosition, type SentPoint } from './heartbeat';
import { useTrackingStore } from '../tracking-store';
import type { PositionSample, TrackingMode } from '../types';

/**
 * Suivi de position pour le partage en temps réel et l'historique.
 *
 * - Premier plan (par défaut) : watchPositionAsync, actif tant que l'app est ouverte.
 * - Arrière-plan (si l'utilisateur l'accorde) : tâche système (service de premier
 *   plan avec notification sur Android, indicateur bleu sur iOS).
 *
 * Le système peut suspendre l'application à tout moment : l'interface affiche
 * toujours l'heure de la dernière position et ne promet pas un suivi continu.
 */
export const LIVE_LOCATION_TASK = 'amigo-live-location';

let foregroundSubscription: Location.LocationSubscription | null = null;
/** Dernière position envoyée (réinitialisée quand le système relance la tâche). */
let lastSent: SentPoint | null = null;

/**
 * Où envoyer les positions. Quand le système relance la tâche en arrière-plan,
 * l'état est inconnu : on essaie les deux, le serveur répond s'il en veut.
 */
const targets = { live: true, history: true };

/** Appelé par useTrackingSync quand les partages ou le réglage d'historique changent. */
export function setTrackingTargets(next: { live: boolean; history: boolean }): void {
  targets.live = next.live;
  targets.history = next.history;
}

/** État de la batterie (null si indisponible : simulateur, refus du système…). */
async function readBattery(): Promise<{ level: number | null; charging: boolean | null }> {
  try {
    const state = await Battery.getPowerStateAsync();
    const level = state.batteryLevel >= 0 ? Math.round(state.batteryLevel * 100) : null;
    const charging =
      state.batteryState === Battery.BatteryState.CHARGING ||
      state.batteryState === Battery.BatteryState.FULL;
    return { level, charging: level === null ? null : charging };
  } catch {
    return { level: null, charging: null };
  }
}

function toSample(
  location: Location.LocationObject,
  battery: { level: number | null; charging: boolean | null },
): PositionSample {
  return {
    lat: location.coords.latitude,
    lng: location.coords.longitude,
    accuracyM: location.coords.accuracy ?? null,
    heading: location.coords.heading ?? null,
    speed: location.coords.speed ?? null,
    recordedAt: new Date(location.timestamp).toISOString(),
    batteryLevel: battery.level,
    batteryCharging: battery.charging,
  };
}

export async function sendPosition(
  location: Location.LocationObject,
  options: { force?: boolean } = {},
): Promise<void> {
  const point = { lat: location.coords.latitude, lng: location.coords.longitude };
  const now = Date.now();
  if (!options.force && !shouldSendPosition(lastSent, point, now)) return;
  try {
    const sample = toSample(location, await readBattery());
    // Pendant un partage, le serveur alimente aussi l'historique.
    let live = false;
    if (targets.live) {
      live = await liveLocationRepository.pushPosition(sample);
      if (!live) targets.live = false;
    }
    let recording = false;
    if (!live && targets.history) {
      recording = await liveLocationRepository.recordHistory(sample);
      if (!recording) targets.history = false;
    }
    lastSent = { ...point, at: now };
    useTrackingStore.getState().set({ lastSentAt: new Date().toISOString(), lastError: null });
    if (!live && !recording) {
      // Plus de partage ni d'historique (arrêtés ailleurs ou expirés) : on coupe le GPS.
      await stopTracking();
    }
  } catch (error) {
    useTrackingStore.getState().set({ lastError: toAppError(error).userMessage });
  }
}

// La tâche doit être définie au chargement du module (portée globale), avant
// tout rendu : ce fichier est importé par le layout racine.
if (!TaskManager.isTaskDefined(LIVE_LOCATION_TASK)) {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
    LIVE_LOCATION_TASK,
    async ({ data, error }) => {
      if (error || !data?.locations?.length) {
        return;
      }
      await sendPosition(data.locations[data.locations.length - 1]!);
    },
  );
}

export async function requestForegroundPermission(): Promise<boolean> {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Location.requestForegroundPermissionsAsync()).granted;
}

/** Demande « Toujours autoriser » (nécessite d'avoir d'abord l'autorisation au premier plan). */
export async function requestBackgroundPermission(): Promise<boolean> {
  if (!(await requestForegroundPermission())) return false;
  const current = await Location.getBackgroundPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Location.requestBackgroundPermissionsAsync()).granted;
}

export async function startTracking(): Promise<TrackingMode> {
  if (!(await requestForegroundPermission())) {
    throw new AppError('permission_denied', {
      userMessage:
        'Autorisez l’accès à votre position dans les réglages du téléphone pour la partager.',
    });
  }
  // Cibles inconnues au démarrage : le premier envoi les détermine.
  targets.live = true;
  targets.history = true;
  // Première position immédiate, pour que les destinataires vous voient tout de suite.
  const first = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  await sendPosition(first, { force: true });

  const background = (await Location.getBackgroundPermissionsAsync()).granted;
  if (background) {
    if (!(await Location.hasStartedLocationUpdatesAsync(LIVE_LOCATION_TASK))) {
      await Location.startLocationUpdatesAsync(LIVE_LOCATION_TASK, {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: TRACKING_OPTIONS.timeIntervalMs,
        // Lecture même à l'arrêt : le filtrage (50 m ou signal de vie) se fait
        // dans sendPosition. iOS ne doit pas suspendre les mises à jour.
        distanceInterval: 0,
        pausesUpdatesAutomatically: false,
        activityType: Location.ActivityType.Other,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: 'Amigo utilise votre position',
          notificationBody: 'Partage ou historique en cours. Ouvrez l’app pour l’arrêter.',
          killServiceOnDestroy: false,
        },
      });
    }
    useTrackingStore.getState().set({ mode: 'background' });
    return 'background';
  }

  if (!foregroundSubscription) {
    foregroundSubscription = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: TRACKING_OPTIONS.timeIntervalMs,
        distanceInterval: 0,
      },
      (location) => void sendPosition(location),
    );
  }
  useTrackingStore.getState().set({ mode: 'foreground' });
  return 'foreground';
}

export async function stopTracking(): Promise<void> {
  foregroundSubscription?.remove();
  foregroundSubscription = null;
  lastSent = null;
  if (await TaskManager.isTaskRegisteredAsync(LIVE_LOCATION_TASK)) {
    await Location.stopLocationUpdatesAsync(LIVE_LOCATION_TASK);
  }
  useTrackingStore.getState().set({ mode: 'off' });
}
