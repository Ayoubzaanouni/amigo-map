import type { EventFormValues } from '../schemas/event-schemas';
import type { EventInput, EventSummary, ParticipantStatus, RsvpStatus } from '../types';

export const RSVP_LABELS: Record<RsvpStatus, string> = {
  pending: 'En attente',
  accepted: 'Participe',
  declined: 'Ne participe pas',
  maybe: 'Peut-être',
};

export const STATUS_LABELS: Record<ParticipantStatus, string> = {
  ...RSVP_LABELS,
  organizer: 'Organisateur',
};

export const RSVP_TONES: Record<
  ParticipantStatus,
  'success' | 'danger' | 'warning' | 'neutral' | 'primary'
> = {
  accepted: 'success',
  declined: 'danger',
  maybe: 'warning',
  pending: 'neutral',
  organizer: 'primary',
};

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const timeFormatter = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** « ven. 12 déc. · 20:00 » ou « ven. 12 déc. · 20:00 – 23:30 ». */
export function formatEventWhen(startsAt: string | Date, endsAt?: string | Date | null): string {
  const start = new Date(startsAt);
  const base = `${dateFormatter.format(start)} · ${timeFormatter.format(start)}`;
  if (!endsAt) return base;
  const end = new Date(endsAt);
  const sameDay = start.toDateString() === end.toDateString();
  return sameDay
    ? `${base} – ${timeFormatter.format(end)}`
    : `${base} → ${dateFormatter.format(end)} · ${timeFormatter.format(end)}`;
}

/** Résumé des réponses : « 3 participent · 1 peut-être · 2 en attente ». */
export function formatCounts(counts: EventSummary['counts']): string {
  const parts = [
    counts.accepted ? `${counts.accepted} participe${counts.accepted > 1 ? 'nt' : ''}` : null,
    counts.maybe ? `${counts.maybe} peut-être` : null,
    counts.pending ? `${counts.pending} en attente` : null,
    counts.declined ? `${counts.declined} refus` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : 'Aucun invité';
}

/** Conversion formulaire → données envoyées au serveur. */
export function formValuesToEventInput(values: EventFormValues): EventInput {
  const name = values.placeName.trim() || values.place?.name || null;
  return {
    title: values.title.trim(),
    description: values.description.trim() || null,
    place: {
      name,
      address: values.place?.address ?? null,
      lat: values.place?.lat ?? null,
      lng: values.place?.lng ?? null,
    },
    startsAt: values.startsAt as Date,
    endsAt: values.endsAt,
    extraInfo: values.extraInfo.trim() || null,
  };
}
