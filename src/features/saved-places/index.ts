// API publique de la feature « saved-places » (lieux enregistrés et alertes d'arrivée / de départ).
export {
  placeKeys,
  useDeletePlace,
  useGeofenceSync,
  useMutePlaceAlert,
  useMyPlaces,
  usePlaceAlertsForMe,
  useSavePlace,
} from './hooks/use-saved-places';
export {
  MAX_PLACES,
  PLACE_EMOJIS,
  RADIUS_OPTIONS,
  regionsToWatch,
} from './services/geofence-regions';
export { syncGeofences } from './services/geofencing';
export type { PlaceAlertForMe, SavedPlace, SavePlaceInput } from './types';
