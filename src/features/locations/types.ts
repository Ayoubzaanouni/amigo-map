export type LocationPrecision = 'city' | 'precise';

/** Résultat du géocodage (ville ou adresse), renvoyé par l'Edge Function « geocode ». */
export interface Place {
  kind: 'city' | 'address';
  label: string;
  name: string;
  city: string | null;
  region: string | null;
  country: string | null;
  countryCode: string | null;
  lat: number;
  lng: number;
}

/** Ma localisation complète (visible par moi seul). */
export interface MyLocation {
  city: string;
  region: string | null;
  country: string;
  countryCode: string | null;
  cityLat: number;
  cityLng: number;
  addressLine: string | null;
  preciseLat: number | null;
  preciseLng: number | null;
  updatedAt: string;
}

/** Localisation d'une personne telle que j'ai le droit de la voir. */
export interface VisibleLocation {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isMe: boolean;
  precision: LocationPrecision;
  city: string;
  region: string | null;
  country: string;
  countryCode: string | null;
  lat: number;
  lng: number;
  addressLine: string | null;
  updatedAt: string;
  sharedGroupIds: string[];
}

export interface LocationGrant {
  id: string;
  precision: LocationPrecision;
  granteeUserId: string | null;
  granteeGroupId: string | null;
  label: string;
  avatarUrl: string | null;
  color: string | null;
}

export type GrantTarget = { userId: string } | { groupId: string };
