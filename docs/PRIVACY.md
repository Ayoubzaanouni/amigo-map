# Politique de confidentialité — Amigo

_Dernière mise à jour : 9 décembre 2026_

Amigo est une application qui aide des amis vivant dans des villes différentes à garder le contact, savoir où chacun habite et organiser des sorties. La confidentialité est au cœur de sa conception : **rien n'est partagé sans votre accord explicite**.

> Ce document décrit le fonctionnement de l'application. Avant une publication sur les stores, l'éditeur doit y ajouter son identité et ses coordonnées (responsable de traitement) et le faire relire si nécessaire.

## 1. Données traitées

| Donnée                                                         | Pourquoi                              | Qui peut la voir                                                                                                 |
| -------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Adresse e-mail, mot de passe (haché)                           | Créer et sécuriser votre compte       | Personne (pas même les autres utilisateurs)                                                                      |
| Pseudo, nom affiché                                            | Vous identifier auprès de vos amis    | Toute personne qui connaît votre pseudo exact                                                                    |
| Prénom, nom, description, photo de profil                      | Personnaliser votre profil            | Vos relations (amis, membres de vos groupes), ou tous les utilisateurs si votre profil est public                |
| Ville de résidence                                             | Afficher vos amis sur la carte        | **Uniquement** les personnes ou groupes que vous autorisez                                                       |
| Adresse précise (facultative)                                  | Faciliter les rencontres              | **Uniquement** les personnes ou groupes autorisés au niveau « adresse précise »                                  |
| Position GPS en direct et niveau de batterie                   | Partage temporaire choisi par vous    | Uniquement les destinataires du partage, jusqu'à sa fin ; pendant une « bulle », seulement une zone de 1 à 25 km |
| Trajets « Je rentre » (destination, heure d'arrivée prévue)    | Rassurer vos proches sur un trajet    | Les destinataires choisis, pendant le trajet                                                                     |
| Check-ins (« bien arrivé », lieu, position si vous la joignez) | Rassurer vos proches                  | Les destinataires choisis, pendant 7 jours                                                                       |
| Statut (« 🍻 Dispo pour un verre ») et sa date de fin          | Dire à vos proches si vous êtes dispo | Vos amis et les membres de vos groupes, jusqu'à la fin choisie                                                   |
| Groupes, amitiés, invitations                                  | Organiser vos cercles d'amis          | Les membres concernés                                                                                            |
| Sorties, réponses et liste « Qui ramène quoi ? »               | Organiser des rencontres              | L'organisateur et les invités                                                                                    |
| Messages, photos, réactions et votes aux sondages              | Discuter (sortie, groupe, privé)      | Les membres de la conversation                                                                                   |
| Dépenses partagées (montants, payeur, parts, remboursements)   | Répartir les frais d'une sortie       | Les participants de la sortie                                                                                    |
| Jeton de notification de l'appareil                            | Vous envoyer des notifications push   | Personne                                                                                                         |

Amigo ne contient **aucune publicité**, **aucun traceur publicitaire** et ne **vend aucune donnée**.

## 2. Localisation

- Votre localisation n'est **jamais** visible par défaut, pas même par vos amis ou les membres de vos groupes.
- Vous choisissez explicitement chaque personne ou groupe autorisé, et le niveau de précision : **ville** (centre de la ville uniquement) ou **adresse précise**.
- Le partage en direct est temporaire : de 15 minutes à 24 heures, ou jusqu'à ce que vous l'arrêtiez. Il s'arrête automatiquement à son terme.
- Sans historique activé, seule la dernière position d'un partage en cours est stockée, puis effacée à la fin du partage.
- L'**historique des positions** est désactivé par défaut. Si vous l'activez, vos déplacements sont enregistrés, y compris hors partage, et conservés 24 h, 7 jours ou 30 jours selon votre choix. Vous seul le voyez, sauf si vous autorisez les personnes qui suivent votre position en direct à voir votre parcours depuis le début de ce partage (jamais pendant une bulle). Vous pouvez l'effacer à tout moment ; le désactiver l'efface entièrement.
- L'accès à la position en arrière-plan n'est demandé que si vous souhaitez que le partage ou l'historique continue application fermée.
- L'appareil photo sert uniquement à scanner les QR codes d'invitation : aucune image n'est enregistrée.
- Les photos que vous envoyez sont **débarrassées de leurs métadonnées**, dont la position GPS de prise de vue.

## 3. Hébergement et sous-traitants

| Service                            | Rôle                                                           | Localisation                                                      |
| ---------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------- |
| Supabase                           | Base de données, authentification, stockage, fonctions serveur | Union européenne (Paris, `eu-west-3`)                             |
| Photon / Nominatim (OpenStreetMap) | Recherche de villes et d'adresses                              | Europe. Seul le texte recherché est transmis, sans votre identité |
| OpenFreeMap                        | Fonds de carte                                                 | Europe. Aucune donnée personnelle transmise                       |
| Expo Push, Google FCM, Apple APNs  | Acheminement des notifications push                            | Le contenu des notifications transite par ces services            |

## 4. Durées de conservation

| Donnée                                      | Durée                            |
| ------------------------------------------- | -------------------------------- |
| Compte, profil, groupes, localisation       | Jusqu'à la suppression du compte |
| Position en direct (et niveau de batterie)  | Jusqu'à la fin du partage        |
| Historique des partages terminés            | 30 jours                         |
| Historique des positions (si activé)        | 24 h, 7 jours ou 30 jours        |
| Notifications                               | 90 jours                         |
| Conversations                               | Tant que la sortie existe        |
| Cache de recherche de lieux (sans identité) | 30 jours                         |

## 5. Vos droits (RGPD)

Depuis l'application, **Profil → Données et confidentialité**, vous pouvez :

- **exporter** toutes vos données (fichier JSON) : droit d'accès et de portabilité ;
- **supprimer votre compte** : effacement immédiat de votre compte, de votre profil, de vos localisations, de vos messages et de vos photos.

Vous pouvez à tout moment modifier votre profil et votre localisation, révoquer une autorisation (effet immédiat), arrêter un partage, choisir vos notifications ou passer votre profil en privé.

Pour toute autre demande, ou pour introduire une réclamation, vous pouvez contacter l'éditeur, ou la CNIL (www.cnil.fr) en France.

## 6. Sécurité

Connexions chiffrées (HTTPS), session chiffrée sur l'appareil, contrôle d'accès appliqué par le serveur sur chaque donnée (Row Level Security), aucune clé secrète dans l'application. Détails techniques : [SECURITY.md](SECURITY.md).
