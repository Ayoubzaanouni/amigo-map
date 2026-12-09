import { STALE_AFTER_MINUTES } from '../constants';

const time = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** « jusqu’à 18:30 », « jusqu’à demain 09:15 », « jusqu’à l’arrêt manuel ». */
export function formatShareEnd(expiresAt: string | null, now: Date = new Date()): string {
  if (!expiresAt) {
    return 'jusqu’à l’arrêt manuel';
  }
  const end = new Date(expiresAt);
  if (sameDay(end, now)) {
    return `jusqu’à ${time(end)}`;
  }
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (sameDay(end, tomorrow)) {
    return `jusqu’à demain ${time(end)}`;
  }
  return `jusqu’au ${end.toLocaleDateString('fr-FR')} ${time(end)}`;
}

/** La position n'a pas été actualisée depuis plusieurs minutes (app suspendue, réseau…). */
export function isStale(recordedAt: string, now: Date = new Date()): boolean {
  return now.getTime() - new Date(recordedAt).getTime() > STALE_AFTER_MINUTES * 60_000;
}

/** Fusionne les destinataires choisis un à un (sans doublon). */
export function toggleRecipient(selected: readonly string[], userId: string): string[] {
  return selected.includes(userId) ? selected.filter((id) => id !== userId) : [...selected, userId];
}
