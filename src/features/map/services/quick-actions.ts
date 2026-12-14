import type { Href } from 'expo-router';

import type { IconName } from '@/components/ui';

export interface QuickAction {
  key: string;
  icon: IconName;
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
          icon: 'place',
          label: state.onTrip ? 'Mon trajet' : 'Je rentre',
          hint: state.onTrip ? 'En cours' : 'Trajet suivi',
          href: '/trip',
        },
        {
          key: 'live',
          icon: 'liveLocation',
          label: state.sharing ? 'Mon partage' : 'En direct',
          hint: state.sharing ? 'En cours' : 'Partager ma position',
          href: '/live-share',
        },
        {
          key: 'check-in',
          icon: 'checkIn',
          label: 'Check-in',
          hint: 'Rassurer',
          href: '/check-in',
        },
        {
          key: 'history',
          icon: 'history',
          label: 'Historique',
          hint: 'Mes trajets',
          href: '/history',
        },
      ],
    },
    {
      title: 'Avec mes amis',
      actions: [
        {
          key: 'status',
          icon: 'celebration',
          label: state.hasStatus ? 'Mon statut' : 'Statut',
          hint: state.hasStatus ? 'Actif' : 'Je suis dispo',
          href: '/status',
        },
        { key: 'event', icon: 'events', label: 'Sortie', hint: 'Proposer', href: '/events/new' },
        {
          key: 'message',
          icon: 'messages',
          label: 'Message',
          hint: 'Écrire',
          href: '/messages/new',
        },
        {
          key: 'friend',
          icon: 'personAdd',
          label: 'Ajouter',
          hint: 'Un ami',
          href: '/groups/friends',
        },
        {
          key: 'places',
          icon: 'pin',
          label: 'Mes lieux',
          hint: 'Alertes d’arrivée',
          href: '/places',
        },
        { key: 'location', icon: 'map', label: 'Ma ville', hint: 'Qui la voit', href: '/location' },
      ],
    },
  ];
}
