export type CheckInKind = 'arrived' | 'safe' | 'on_my_way';

export interface CheckIn {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  kind: CheckInKind;
  message: string | null;
  placeLabel: string | null;
  lat: number | null;
  lng: number | null;
  createdAt: string;
  isMine: boolean;
  /** Destinataires (uniquement pour ses propres check-ins). */
  recipientNames: string[] | null;
}

export interface SendCheckInInput {
  kind: CheckInKind;
  recipientIds: string[];
  groupId: string | null;
  message: string | null;
  placeLabel: string | null;
  position: { lat: number; lng: number; accuracyM: number | null } | null;
}
