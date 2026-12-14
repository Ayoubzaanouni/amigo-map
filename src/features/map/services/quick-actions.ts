import type { Href } from 'expo-router';

export interface QuickAction {
  key: string;
  emoji: string;
  label: string;
  /** Ce que fait l'action, en quelques mots. */
  hint: string;
  href: Href;
}

export interface QuickActionSection {
  title: string;
  actions: readonly QuickAction[];
}

/**
 * Toutes les actions de l'app, à un geste de la carte. L'état en cours
 * (partage, trajet, statut) remplace le libellé pour montrer ce qui est actif.
 */
export function quickActionSections(state: {
  sharing: boolean;
  onTrip: boolean;
  hasStatus: boolean;
}): QuickActionSection[] {
  return [
    {
      title: 'Ma position',
      actions: [
        {
          key: 'trip',
          emoji: '🏠',
          label: state.onTrip ? 'Mon trajet' : 'Je rentre',
          hint: state.onTrip ? 'En cours' : 'Trajet suivi',
          href: '/trip',
        },
        {
          key: 'live',
          emoji: '📍',
          label: state.sharing ? 'Mon partage' : 'En direct',
          hint: state.sharing ? 'En cours' : 'Partager ma position',
          href: '/live-share',
        },
        {
          key: 'check-in',
          emoji: '✅',
          label: 'Check-in',
          hint: 'Bien arrivé·e',
          href: '/check-in',
        },
      ],
    },
    {
      title: 'Avec mes amis',
      actions: [
        {
          key: 'status',
          emoji: '🍻',
          label: state.hasStatus ? 'Mon statut' : 'Statut',
          hint: state.hasStatus ? 'Actif' : 'Je suis dispo',
          href: '/status',
        },
        { key: 'event', emoji: '🎉', label: 'Sortie', hint: 'Proposer', href: '/events/new' },
        { key: 'message', emoji: '💬', label: 'Message', hint: 'Écrire', href: '/messages/new' },
        { key: 'friend', emoji: '🤝', label: 'Ajouter', hint: 'Un ami', href: '/groups/friends' },
        {
          key: 'places',
          emoji: '📌',
          label: 'Mes lieux',
          hint: 'Alertes d’arrivée',
          href: '/places',
        },
        { key: 'location', emoji: '🗺️', label: 'Ma ville', hint: 'Qui la voit', href: '/location' },
      ],
    },
  ];
}
