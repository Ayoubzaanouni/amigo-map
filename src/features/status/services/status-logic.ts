import type { StatusDuration } from '../types';

/** Statuts proposés (modifiables avant publication). */
export const STATUS_PRESETS: readonly { emoji: string; text: string }[] = [
  { emoji: '🍻', text: 'Dispo pour un verre' },
  { emoji: '🎉', text: 'Partant·e pour sortir' },
  { emoji: '🍽️', text: 'Dispo pour manger' },
  { emoji: '🏠', text: 'À la maison' },
  { emoji: '💼', text: 'Au travail' },
  { emoji: '📚', text: 'Occupé·e' },
  { emoji: '✈️', text: 'En voyage' },
  { emoji: '😴', text: 'Ne pas déranger' },
];

export const STATUS_DURATIONS: readonly { value: StatusDuration; label: string }[] = [
  { value: '1h', label: '1 h' },
  { value: '3h', label: '3 h' },
  { value: 'tonight', label: 'Ce soir' },
  { value: '24h', label: '24 h' },
];

const HOUR = 3_600_000;

/**
 * Date de fin d'un statut. « Ce soir » = 23 h 59 aujourd'hui (ou dans une
 * heure s'il reste moins de 30 minutes avant minuit).
 */
export function statusExpiry(duration: StatusDuration, now: Date = new Date()): Date {
  switch (duration) {
    case '1h':
      return new Date(now.getTime() + HOUR);
    case '3h':
      return new Date(now.getTime() + 3 * HOUR);
    case '24h':
      return new Date(now.getTime() + 24 * HOUR);
    case 'tonight': {
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59);
      return end.getTime() - now.getTime() < HOUR / 2 ? new Date(now.getTime() + HOUR) : end;
    }
  }
}

const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const date = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

/** « jusqu'à 23:59 », « jusqu'à demain 14:00 » ou « jusqu'au lundi 15 décembre ». */
export function formatStatusUntil(expiresAt: string, now: Date = new Date()): string {
  const end = new Date(expiresAt);
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(end) - startOf(now)) / 86_400_000);
  if (days <= 0) return `jusqu’à ${time.format(end)}`;
  if (days === 1) return `jusqu’à demain ${time.format(end)}`;
  return `jusqu’au ${date.format(end)}`;
}

/** Libellé complet d'un statut : « 🍻 Dispo pour un verre ». */
export function statusLabel(status: { emoji: string; text: string | null }): string {
  return status.text ? `${status.emoji} ${status.text}` : status.emoji;
}

/** Vrai si le statut n'est pas encore expiré. */
export function isStatusActive(expiresAt: string, now: Date = new Date()): boolean {
  return new Date(expiresAt).getTime() > now.getTime();
}
