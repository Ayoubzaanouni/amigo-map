import type { CheckIn, CheckInKind } from '../types';

export const CHECK_IN_KINDS: readonly { value: CheckInKind; label: string; emoji: string }[] = [
  { value: 'arrived', label: 'Je suis bien arrivé·e', emoji: '🏁' },
  { value: 'safe', label: 'Tout va bien', emoji: '👍' },
  { value: 'on_my_way', label: 'Je suis en route', emoji: '🚶' },
];

const BY_KIND = Object.fromEntries(CHECK_IN_KINDS.map((k) => [k.value, k])) as Record<
  CheckInKind,
  (typeof CHECK_IN_KINDS)[number]
>;

/** Titre lisible : « 🏁 Alice est bien arrivé·e » / « 🏁 Vous : bien arrivé·e ». */
export function describeCheckIn(checkIn: Pick<CheckIn, 'kind' | 'displayName' | 'isMine'>): string {
  const { emoji } = BY_KIND[checkIn.kind];
  const verb = { arrived: 'est bien arrivé·e', safe: 'va bien', on_my_way: 'est en route' }[
    checkIn.kind
  ];
  return checkIn.isMine
    ? `${emoji} Vous : ${BY_KIND[checkIn.kind].label.toLowerCase()}`
    : `${emoji} ${checkIn.displayName} ${verb}`;
}
