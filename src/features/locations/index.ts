// API publique de la feature « locations » (lieu de résidence et partage).
export { PlaceSearch } from './components/place-search';
export {
  locationKeys,
  useAddGrant,
  useClearPreciseAddress,
  useDeleteMyLocation,
  useGeocode,
  useLocationGrants,
  useMyLocation,
  useRemoveGrant,
  useSetCity,
  useSetPreciseAddress,
  useUpdateGrant,
  useVisibleLocations,
} from './hooks/use-locations';
export { locationsRepository } from './repositories/locations-repository';
export * from './services/location-format';
export type {
  GrantTarget,
  LocationGrant,
  LocationPrecision,
  MyLocation,
  Place,
  VisibleLocation,
} from './types';
