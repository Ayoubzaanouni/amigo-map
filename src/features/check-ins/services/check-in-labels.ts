import type { CheckIn, CheckInKind } from '../types';

export const CHECK_IN_KINDS: readonly { value: CheckInKind; label: string }[] = [
  { value: 'arrived', label: 'Je suis sur place' },
  { value: 'safe', label: 'Tout va bien' },
  { value: 'on_my_way', label: 'Je suis en route' },
];

const VERBS: Record<CheckInKind, string> = {
  arrived: 'vient d’arriver',
  safe: 'va bien',
  on_my_way: 'est en route',
};

const LABELS = Object.fromEntries(CHECK_IN_KINDS.map((k) => [k.value, k.label])) as Record<
  CheckInKind,
  string
>;

/** Titre lisible : « Alice vient d’arriver » / « Vous : je suis sur place ». */
export function describeCheckIn(checkIn: Pick<CheckIn, 'kind' | 'displayName' | 'isMine'>): string {
  return checkIn.isMine
    ? `Vous : ${LABELS[checkIn.kind].toLowerCase()}`
    : `${checkIn.displayName} ${VERBS[checkIn.kind]}`;
}
