import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { savedPlacesRepository } from '../repositories/saved-places-repository';
import type { SavedPlace } from '../types';
import { regionsToWatch } from './geofence-regions';

/**
 * Alertes de lieux : le système surveille les zones (géorepérage) et réveille
 * l'app à l'entrée ou à la sortie. Seul l'événement est envoyé au serveur,
 * jamais la position. Nécessite l'autorisation de localisation « Toujours ».
 */
export const PLACE_ALERTS_TASK = 'amigo-place-alerts';

// Définie au chargement du module (portée globale) : importé par le layout racine.
if (!TaskManager.isTaskDefined(PLACE_ALERTS_TASK)) {
  TaskManager.defineTask<{
    eventType: Location.GeofencingEventType;
    region: Location.LocationRegion;
  }>(PLACE_ALERTS_TASK, async ({ data, error }) => {
    if (error || !data?.region?.identifier) return;
    const event = data.eventType === Location.GeofencingEventType.Enter ? 'enter' : 'exit';
    try {
      await savedPlacesRepository.reportEvent(data.region.identifier, event);
    } catch {
      // Hors connexion : l'événement est perdu (pas de file d'attente, choix assumé).
    }
  });
}

/** Démarre, met à jour ou arrête la surveillance selon les lieux et la préférence. */
export async function syncGeofences(
  places: readonly SavedPlace[],
  enabled: boolean,
): Promise<'on' | 'off' | 'denied'> {
  const regions = enabled ? regionsToWatch(places) : [];
  const started = await Location.hasStartedGeofencingAsync(PLACE_ALERTS_TASK).catch(() => false);
  if (regions.length === 0) {
    if (started) await Location.stopGeofencingAsync(PLACE_ALERTS_TASK);
    return 'off';
  }
  const background = await Location.getBackgroundPermissionsAsync();
  if (!background.granted) {
    if (started) await Location.stopGeofencingAsync(PLACE_ALERTS_TASK);
    return 'denied';
  }
  // startGeofencingAsync remplace les zones déjà surveillées par cette tâche.
  await Location.startGeofencingAsync(PLACE_ALERTS_TASK, regions);
  return 'on';
}
