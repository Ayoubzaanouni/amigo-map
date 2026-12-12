export interface SavedPlace {
  id: string;
  name: string;
  emoji: string;
  lat: number;
  lng: number;
  radiusM: number;
  recipientIds: string[];
  recipientNames: string[];
}

export interface SavePlaceInput {
  id: string | null;
  name: string;
  emoji: string;
  lat: number;
  lng: number;
  radiusM: number;
  recipientIds: string[];
}

/** Lieu d'un ami qui me prévient de ses arrivées et départs (sans coordonnées). */
export interface PlaceAlertForMe {
  ownerId: string;
  ownerName: string;
  avatarUrl: string | null;
  placeId: string;
  placeName: string;
  emoji: string;
}

export type PlaceEvent = 'enter' | 'exit';
