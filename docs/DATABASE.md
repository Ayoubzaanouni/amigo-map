# Base de données

PostgreSQL (Supabase). Toutes les évolutions passent par des **migrations SQL versionnées** dans `supabase/migrations/`. Ce document décrit le modèle cible ; la colonne « Phase » indique quand chaque table est introduite.

## Conventions

- Clés primaires `uuid` (`gen_random_uuid()`), horodatages `timestamptz` (`created_at`, `updated_at` maintenu par trigger).
- Noms de tables au pluriel en `snake_case`, énumérations PostgreSQL pour les statuts.
- **RLS activée sur toutes les tables du schéma `public`**, sans exception.
- Les utilisateurs sont ceux de `auth.users` (géré par Supabase Auth) ; les données applicatives sont dans `profiles`.
- Opérations multi-tables : fonctions SQL (`security definer`, `search_path` fixé) appelées en RPC.

## Modèle

| Table                       | Phase | Colonnes clés                                                                                                                                                                                       | Contraintes / suppression                                                            |
| --------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `profiles`                  | 1     | `id` PK → `auth.users`, `username` (unique, insensible à la casse), `display_name`, `first_name`, `last_name`, `bio` (≤ 160), `avatar_path`, `profile_visibility` (`private` par défaut / `public`) | CASCADE à la suppression du compte ; créé automatiquement à l'inscription (trigger)  |
| `friendships`               | 2     | `user_a`, `user_b` (CHECK `user_a < user_b`), `requested_by`, `status` (`pending`/`accepted`/`blocked`)                                                                                             | UNIQUE(`user_a`,`user_b`), CASCADE                                                   |
| `groups`                    | 2     | `name`, `description`, `avatar_path`, `color`, `created_by`                                                                                                                                         | `created_by` SET NULL                                                                |
| `group_members`             | 2     | PK(`group_id`,`user_id`), `role` (`owner`/`admin`/`member`)                                                                                                                                         | CASCADE ; au moins un `owner` garanti                                                |
| `group_invitations`         | 2     | `group_id`, `inviter_id`, `invitee_id`, `status`, `expires_at`                                                                                                                                      | index unique partiel (`group_id`,`invitee_id`) WHERE `status = 'pending'`            |
| `locations`                 | 3     | `user_id` PK, `city`, `country_code`, `city_lat/lng`, `address_line`, `street_number`, `street`, `postal_code`, `precise_lat/lng`                                                                   | RLS : propriétaire uniquement ; lecture par les autres via `get_visible_locations()` |
| `location_grants`           | 3     | `owner_id`, `grantee_user_id` **ou** `grantee_group_id`, `precision` (`city`/`precise`)                                                                                                             | CHECK exactement une cible ; révocation = suppression                                |
| `location_shares`           | 4     | `owner_id`, `source_group_id`, `starts_at`, `expires_at` (NULL = jusqu'à arrêt manuel), `stopped_at`                                                                                                |                                                                                      |
| `location_share_recipients` | 4     | PK(`share_id`,`recipient_id`)                                                                                                                                                                       | CASCADE                                                                              |
| `live_positions`            | 4     | `user_id` PK, `lat`, `lng`, `accuracy_m`, `heading`, `speed`, `recorded_at`, `battery_level`, `battery_charging`                                                                                    | dernière position uniquement (historique séparé, sur option)                         |
| `events`                    | 5     | `organizer_id`, `title`, `description`, `place_name`, `address`, `lat/lng`, `starts_at`, `ends_at`, `group_id`, `extra_info`, `status`                                                              | CASCADE organisateur                                                                 |
| `event_invitations`         | 5     | PK(`event_id`,`invitee_id`), `status` (`pending`/`accepted`/`declined`/`maybe`), `responded_at`                                                                                                     | CASCADE                                                                              |
| `conversations`             | 6     | `type` (`event`/`group`/`direct`), `event_id` (unique), `group_id`, `last_message_at`                                                                                                               | CASCADE depuis l'événement                                                           |
| `conversation_members`      | 6     | PK(`conversation_id`,`user_id`), `last_read_at`, `muted`                                                                                                                                            | CASCADE                                                                              |
| `messages`                  | 6     | `conversation_id`, `sender_id`, `kind`, `body` (≤ 4000), `image_path`, `created_at`, `deleted_at`                                                                                                   | index (`conversation_id`, `created_at DESC`) ; `sender_id` SET NULL                  |
| `notifications`             | 5     | `user_id`, `type`, `payload` (jsonb), `read_at`                                                                                                                                                     | rétention 90 jours                                                                   |
| `notification_preferences`  | 5     | PK(`user_id`,`type`), `push_enabled`                                                                                                                                                                | CASCADE                                                                              |
| `devices`                   | 5     | `user_id`, `expo_push_token` (unique), `platform`, `app_version`, `last_seen_at`                                                                                                                    | CASCADE                                                                              |
| `geocode_cache`             | 3     | `query_hash` PK, `provider`, `result` (jsonb)                                                                                                                                                       | accès `service_role` uniquement ; rétention 30 jours                                 |

## Fonctions d'aide aux politiques RLS

`security definer`, `stable`, `search_path = ''` :

- `is_group_member(group_id)`, `is_group_admin(group_id)`
- `is_conversation_member(conversation_id)`
- `are_connected(a, b)` : amis, co-membres d'un groupe ou co-participants (renvoie `false` en phase 1, enrichie à chaque phase ; ne donne jamais accès à la localisation)
- `location_access_level(owner_id) → none | city | precise`

## Profils : règles de visibilité (phase 1, implémenté)

| Qui                            | Voit                                                                                                                                                                       |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Soi-même                       | son profil complet, modifiable (sauf `id` et horodatages)                                                                                                                  |
| Une relation (`are_connected`) | le profil complet                                                                                                                                                          |
| Tout utilisateur connecté      | le profil complet si `public` ; sinon seulement l'identité minimale (`id`, pseudo, nom affiché, avatar) via `find_profile_by_username(pseudo exact)`, pour pouvoir inviter |
| Visiteur non connecté          | rien (seule `is_username_available()` est accessible, pour le formulaire d'inscription)                                                                                    |

Le profil est créé par le trigger `on_auth_user_created` avec le pseudo et le nom transmis à l'inscription (`raw_user_meta_data`). Si le pseudo est déjà pris (comparaison insensible à la casse), un pseudo `amigo_xxxxxxxxxxxx` est généré.

> Piège rencontré : dans une fonction `search_path = ''`, l'opérateur `=` ne trouve pas celui de `citext` (schéma `extensions`) et la comparaison devient sensible à la casse. Utiliser `operator(extensions.=)`.

## Stockage de fichiers (Supabase Storage)

| Bucket         | Phase | Règles                                                                                                                          |
| -------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------- |
| `avatars`      | 1     | public en lecture (URL non devinable), écriture uniquement dans `{user_id}/…` par son propriétaire, 2 Mo max, images uniquement |
| `group-images` | 2     | lecture membres du groupe, écriture admins                                                                                      |
| `chat-images`  | 6     | lecture membres de la conversation uniquement                                                                                   |

## Conservation des données

| Donnée              | Durée                                               |
| ------------------- | --------------------------------------------------- |
| Position temps réel | supprimée à la fin du partage                       |
| Partages expirés    | purgés après 30 jours                               |
| Notifications       | 90 jours                                            |
| Cache de géocodage  | 30 jours                                            |
| Messages            | tant que la conversation existe                     |
| Compte supprimé     | suppression immédiate en cascade + fichiers Storage |

## Commandes utiles

```bash
npx supabase start                  # démarre la stack locale (Docker)
npx supabase migration new <nom>    # crée une migration vide horodatée
npx supabase db reset               # rejoue migrations + seed
npx supabase test db                # exécute les tests pgTAP
npm run db:types                    # régénère src/types/database.ts
```

## Phase 2 : amitiés et groupes (implémenté)

**Lecture** par la RLS (`friendships` : les deux personnes ; `groups` : membres et invités ; `group_members` : membres ; `group_invitations` : invité et administrateurs). **Écriture** uniquement par fonctions SQL, qui revérifient les droits :

| Fonction                                                                                                                   | Règle                                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `send_friend_request(target)`                                                                                              | Crée une demande ; une demande croisée vaut acceptation                                                                  |
| `respond_friend_request(requester, accept)` · `remove_friendship(other)`                                                   | Réponse / suppression / annulation                                                                                       |
| `list_my_friendships()`                                                                                                    | Identité minimale de l'autre personne + sens (`incoming`, `outgoing`, `mutual`)                                          |
| `create_group(name, description, color)`                                                                                   | Le créateur devient `owner`                                                                                              |
| `invite_to_group(group, user)` · `cancel_group_invitation(id)`                                                             | Propriétaire et administrateurs ; une invitation en attente par personne, expiration 30 jours                            |
| `respond_to_group_invitation(id, accept)`                                                                                  | L'invité uniquement                                                                                                      |
| `set_group_member_role(group, user, role)`                                                                                 | Propriétaire et administrateurs promeuvent ; seul le propriétaire rétrograde un administrateur                           |
| `remove_group_member(group, user)`                                                                                         | Administrateurs excluent des membres ; seul le propriétaire exclut un administrateur ; personne n'exclut le propriétaire |
| `transfer_group_ownership(group, user)` · `delete_group(group)`                                                            | Propriétaire uniquement                                                                                                  |
| `leave_group(group)`                                                                                                       | Tout membre                                                                                                              |
| `list_my_groups()` · `list_group_members(group)` · `list_my_group_invitations()` · `list_group_pending_invitations(group)` | Listes enrichies (rôle, nombre de membres, nom de l'invitant…)                                                           |

**Invariant** : le trigger `group_members_ensure_owner` garantit un propriétaire unique (index unique partiel) et toujours présent. Quand le propriétaire part ou que son compte est supprimé, la propriété passe au plus ancien administrateur, sinon au plus ancien membre. Le groupe est supprimé quand il n'a plus de membre.

`are_connected` vaut désormais « amis » ou « membres d'un même groupe ». Elle rend le **profil** visible, **jamais la localisation**.

Images : bucket public `group-images`, dossier `<group_id>/`, écriture réservée aux administrateurs. Elles sont supprimées par l'application avant `delete_group`.

## Phase 3 : localisation et partage (implémenté)

| Objet                                                        | Rôle                                                                                                                                                                                         |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `locations`                                                  | Ville (centre géocodé) + adresse précise facultative. RLS : **propriétaire uniquement**, en lecture comme en écriture                                                                        |
| `location_grants`                                            | Autorisation explicite vers une personne **ou** un groupe dont on est membre, niveau `city` ou `precise`. Révocation = suppression, effet immédiat                                           |
| `location_access_level(owner, viewer)`                       | Maximum entre l'autorisation directe et celles des groupes dont **les deux** personnes sont membres. Quitter le groupe coupe l'accès                                                         |
| `get_visible_locations(group?)`                              | Seule porte de lecture : renvoie les coordonnées précises uniquement au niveau `precise`, sinon le centre de la ville (adresse `NULL`). Renvoie aussi les groupes communs (couleurs, filtre) |
| `list_my_location_grants()`                                  | Autorisations accordées, avec nom et visuel du bénéficiaire                                                                                                                                  |
| `geocode_cache`, `geocode_rate_limits`, `geocode_rate_hit()` | Cache 30 jours et limite de 30 requêtes/min/utilisateur pour l'Edge Function `geocode`, accès `service_role` uniquement                                                                      |

**Durcissement** : `anon` ne peut exécuter aucune fonction (privilèges par défaut de Supabase retirés), sauf `is_username_available`.

Tests : `supabase/tests/004_locations.test.sql` (26 assertions). Ils couvrent : privé par défaut, même groupe sans autorisation, niveau ville sans aucune coordonnée précise, autorisation de groupe, maximum des autorisations, départ du groupe, révocation et visiteur non connecté.

## Phase 4 : partage en temps réel (implémenté)

| Objet                                                                 | Rôle                                                                                                                         |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `location_shares`                                                     | Partage : propriétaire, groupe source éventuel, `expires_at` (`NULL` = jusqu'à l'arrêt), `stopped_at`                        |
| `location_share_recipients`                                           | Destinataires figés à la création                                                                                            |
| `live_positions`                                                      | Dernière position par utilisateur, publiée dans `supabase_realtime`                                                          |
| `start_location_share`, `stop_location_share`, `update_live_position` | Seules écritures possibles. `update_live_position` renvoie `false` sans partage actif et ignore les positions plus anciennes |
| `list_my_active_shares`, `get_visible_live_positions`                 | Lectures enrichies                                                                                                           |
| `purge_expired_location_data` + job `pg_cron` toutes les 5 min        | Ménage uniquement : la sécurité ne dépend pas de ce job                                                                      |

Tests : `005_live_location.test.sql` (22 assertions), 111 au total.

## Phase 5 : sorties et notifications (implémenté)

| Objet                                                                                                 | Rôle                                                                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `events`, `event_invitations`                                                                         | Sortie et réponses (`pending`, `accepted`, `declined`, `maybe`). RLS : organisateur et invités                                                                                             |
| `create_event`, `update_event`, `invite_to_event`, `respond_to_event`, `cancel_event`, `delete_event` | Écritures contrôlées : invités = amis ou co-membres, sortie dans le futur, fin après début, coordonnées complètes                                                                          |
| `list_my_events(past)`, `get_event`, `list_event_participants`                                        | Lectures enrichies (statut, compteurs, organisateur, groupe)                                                                                                                               |
| `notifications`, `notification_preferences`, `devices`                                                | Notifications par utilisateur (RLS : les siennes), préférences push par type, jetons Expo (`register_device` transfère un jeton entre comptes)                                             |
| Schéma `private`                                                                                      | Non exposé par l'API. Contient `app_config` (URL des fonctions + secret push, propres à chaque environnement), `notify()`, les triggers de notification et `run_scheduled_notifications()` |
| Jobs `pg_cron`                                                                                        | `scheduled-notifications` (chaque minute) et `purge-expired-location-data` (toutes les 5 min)                                                                                              |

Tests : `006_events_notifications.test.sql` (29 assertions), 140 au total.

## Phase 6 : chat (implémenté)

| Objet                                                                                                          | Rôle                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `conversations`                                                                                                | Une par sortie (`event_id` unique, suppression en cascade), titre synchronisé avec la sortie                                                                           |
| `conversation_members`                                                                                         | Ajoutés par triggers (organisateur, invités). L'utilisateur peut modifier `last_read_at` et `muted`                                                                    |
| `messages`                                                                                                     | `text`, `image` ou `system`. Lecture réservée aux membres (RLS, aussi appliquée par Realtime). Aucune écriture directe : uniquement `send_message` et `delete_message` |
| `list_my_conversations`, `list_messages(before, limit)`, `list_conversation_members`, `mark_conversation_read` | Lectures enrichies : non-lus (hors messages système), auteur, réponse à la sortie                                                                                      |
| Bucket `chat-images`                                                                                           | Privé. Lecture par les membres, écriture dans son sous-dossier `<conversation>/<user>/`                                                                                |

Tests : `007_chat.test.sql` (22 assertions), 162 au total.

## Invitations par lien (implémenté)

| Objet                                                                                             | Rôle                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `invite_links`                                                                                    | Jeton (clé primaire, base64url de 22 caractères), type `friend`/`group`/`event`, cible, expiration (7 jours), révocation, compteur. RLS active **sans aucun accès direct** |
| `create_invite_link`, `revoke_invite_link`, `get_invite`, `accept_invite`, `list_my_invite_links` | Création contrôlée (rôles), aperçu (`valid`, `expired`, `revoked`, `own`, `already`), acceptation transactionnelle                                                         |

Tests : `008_invite_links.test.sql` (24 assertions), 186 au total.

## Modération (implémenté)

| Objet                                                                                   | Rôle                                                                                                                                                          |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user_blocks`                                                                           | Blocages (`blocker_id`, `blocked_id`). Aucun accès direct                                                                                                     |
| `user_reports`                                                                          | Signalements (motif, précisions, message, statut `open` / `resolved` / `dismissed`). Aucun accès direct pour les utilisateurs, traités via le tableau de bord |
| `messages.hidden_at`                                                                    | Masquage par la modération, ou automatique après 3 signalements distincts                                                                                     |
| `block_user`, `unblock_user`, `list_blocked_users`, `report_user`, `is_blocked_between` | API. `block_user` nettoie amitié, autorisations, partages et invitations                                                                                      |
| Triggers `*_enforce_blocks`                                                             | Garde-fous à l'insertion : amitiés, invitations de groupe et de sortie, destinataires de partage                                                              |

Tests : `009_moderation.test.sql` (24 assertions), 212 au total.

## Dépenses partagées (implémenté)

Migration `20261217100000_expenses.sql`. Un carnet par sortie, fonctionnant comme Tricount.

| Table                 | Rôle                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `expense_books`       | Carnet d'une sortie (`event_id` unique) et sa devise (code ISO à 3 lettres)                                         |
| `expenses`            | Dépense : titre, montant en **centimes** (`bigint`), payeur, catégorie, date, mode de partage (`equal` / `amounts`) |
| `expense_shares`      | Part de chaque bénéficiaire (centimes). La somme des parts égale toujours le montant                                |
| `expense_settlements` | Remboursement enregistré : « A a remboursé X à B »                                                                  |

- **Qui participe** : l'organisateur et les invités qui n'ont pas refusé (`is_expense_participant`). Ils sont les seuls à pouvoir être payeurs ou bénéficiaires.
- **Lecture** : participants de la sortie (RLS). **Écriture** : uniquement par fonctions (`create_expense_book`, `add_expense`, `update_expense`, `delete_expense`, `add_settlement`, `delete_settlement`). Tout participant peut corriger une dépense, comme dans Tricount.
- **Partage égal** : division entière ; les centimes restants vont aux premiers identifiants dans l'ordre croissant. L'app fait le même calcul pour son aperçu (`splitEqually`).
- **Solde** = payé − parts dues + remboursements envoyés − remboursements reçus (`get_expense_balances`). La somme des soldes vaut toujours 0.
- **Remboursements suggérés** : calculés dans l'app (`suggestSettlements`). L'algorithme associe le plus gros débiteur au plus gros créancier, ce qui donne au plus n − 1 virements.
- **Intégration** : chaque dépense ajoutée produit un message système dans la conversation de la sortie et une notification `expense_added` pour chaque bénéficiaire.
- Tests : `supabase/tests/010_expenses.test.sql` (29 assertions), 241 au total. Données de démo : le dîner au Marais a un carnet (Alice +50 €, Bruno −20 €, Chloé −30 €).

## Batterie pendant le partage en direct (implémenté)

Migration `20261218100000_live_battery.sql`. Fonctionnalité inspirée des applications de localisation familiale, adaptée à nos règles de confidentialité.

- `live_positions.battery_level` (0–100) et `battery_charging` : envoyés **uniquement avec la position**, donc seulement pendant un partage actif. Ils sont supprimés avec elle à la fin du partage, sans historique.
- Visibles par les seuls destinataires du partage (`get_visible_live_positions`).
- **Alerte `low_battery`** quand la batterie passe sous 15 % hors charge. Une seule par descente : il faut repasser au-dessus de 15 % pour en déclencher une autre. Elle prévient que la position risque de s'arrêter.
- Tests : `011_live_battery.test.sql`.

## Check-ins (implémenté)

Migration `20261219100000_check_ins.sql`.

- `check_ins` (`arrived` / `safe` / `on_my_way`) avec un message, un lieu et une **position facultative** : l'utilisateur choisit de la joindre, l'option est désactivée par défaut. `check_in_recipients` liste les destinataires.
- Envoi par `send_check_in` à des amis ou co-membres et/ou à un groupe, en excluant les personnes bloquées. Chaque destinataire reçoit une notification `check_in`.
- Lecture par l'auteur et les destinataires (`list_check_ins`). Seul l'auteur voit la liste des destinataires. **Effacé après 7 jours** (pg_cron `purge-old-check-ins`).
- `request_check_in(user)` : « Des nouvelles ? ». Limité à une demande toutes les 10 minutes par personne (code `P0429`, limite applicative), refusé en cas de blocage.
- Tests : `012_check_ins.test.sql`.

## Alerte SOS et contacts d'urgence (implémenté)

Migration `20261220100000_sos.sql`.

- `emergency_contacts` : jusqu'à 10 amis ou co-membres, aucun par défaut. Le contact est prévenu quand on l'ajoute (`emergency_contact_added`) et peut se retirer (`leave_emergency_contacts`).
- `sos_alerts` : une seule alerte active par personne (index unique partiel), avec position facultative. `sos_alert_recipients` fige les destinataires au moment du déclenchement.
- `trigger_sos` notifie chaque contact (`sos`). Le push de ce type est **toujours envoyé**, même si les notifications sont désactivées, en priorité haute et sur le canal Android `sos`. Redéclencher met seulement la position à jour. L'app démarre ensuite un partage en direct d'1 h avec les contacts.
- `resolve_sos` (« Je vais bien ») prévient les contacts (`sos_resolved`). Les alertes non terminées expirent après 24 h et sont effacées 7 jours après leur fin (pg_cron `purge-sos-alerts`).
- Amigo n'appelle pas les secours : les écrans proposent d'appeler le 112.
- Tests : `013_sos.test.sql`.

## Lieux et alertes d'arrivée / de départ (implémenté)

Migration `20261221100000_saved_places.sql`.

- `saved_places` : jusqu'à 10 lieux par personne (nom, emoji, centre, rayon de 50 à 2000 m). Les **coordonnées ne sont visibles que par le propriétaire**.
- `place_alert_recipients` : amis ou co-membres prévenus pour chaque lieu. Ils ne voient que le nom du lieu (`list_place_alerts_for_me`, transparence) et peuvent se désabonner (`mute_place_alert`).
- `report_place_event(place, enter|exit)` : appelé par le téléphone du propriétaire, dont le système détecte l'entrée ou la sortie de zone. **La position n'est jamais envoyée.** Notifications `place_arrival` / `place_departure`. Un même événement répété dans les 5 minutes est ignoré.
- App : tâche de géorepérage `amigo-place-alerts` (expo-location). Elle n'est activée que si l'utilisateur l'active sur le téléphone et accorde la localisation « Toujours », et ne surveille que les lieux qui ont au moins un destinataire.
- Tests : `014_saved_places.test.sql`.

## Messages privés et discussions de groupe (implémenté)

Migration `20261222100000_direct_group_chat.sql`.

- `conversations.direct_key` (`uuidA:uuidB`, unique) : une seule discussion privée par paire. Elle est créée à la demande (`get_or_create_direct_conversation`), seulement entre personnes reliées (amis ou co-membres) et non bloquées.
- `conversations.group_id` (unique) : discussion d'un groupe créée à la demande par un membre (`get_or_create_group_conversation`). Des triggers la synchronisent avec `group_members` : les arrivants y entrent, ceux qui partent en sortent, et son titre suit le nom du groupe.
- `send_message` refuse l'envoi dans une discussion privée si l'un des deux a bloqué l'autre.
- `list_my_conversations` renvoie aussi `type`, `group_id`, `peer_user_id` et l'avatar à afficher (photo de l'autre personne ou image du groupe). Le titre d'une discussion privée est le nom de l'autre personne, et sa notification ne porte que le nom de l'expéditeur.
- Tests : `015_direct_group_chat.test.sql`.

## Réactions et réponses dans le chat (implémenté)

Migration `20261223100000_message_reactions_replies.sql`.

- `message_reactions` (PK `message_id`, `user_id`) : une réaction emoji par personne et par message. Lecture réservée aux membres de la conversation (RLS). Écriture uniquement via `toggle_message_reaction(message, emoji)` : le même emoji retire la réaction, un autre la remplace. Pas de réaction sur un message système, supprimé ou masqué.
- `messages.reply_to_id` : message cité (même conversation, `on delete set null`). `send_message` gagne `p_reply_to`.
- `list_messages` renvoie aussi la citation (`reply_sender_name`, `reply_kind`, `reply_body`, à `null` si le message cité est supprimé, masqué ou écrit par une personne bloquée) et `reactions` (jsonb agrégé `[{ emoji, count, mine }]`, sans les réactions des personnes bloquées).
- Temps réel : réagir met à jour `messages.updated_at`. Les abonnés de la conversation reçoivent ce changement par la publication déjà filtrée par la RLS. Les réactions ne sont pas publiées directement, car Realtime n'applique pas la RLS aux suppressions.
- `delete_message` retire aussi les réactions du message.
- Tests : `016_message_reactions_replies.test.sql`.

## Sondages dans le chat (implémenté)

Migrations `20261224100000_polls_enum.sql` (valeur `poll` de `message_kind`, dans un fichier séparé car une valeur d'enum n'est utilisable qu'une fois sa transaction validée) et `20261224100100_polls.sql`.

- `polls` (lié à un message `kind = 'poll'`, `body` = la question), `poll_options` (2 à 10, sans doublon, ordre conservé), `poll_votes` (PK `option_id`, `user_id`). Lecture réservée aux membres de la conversation (RLS). Aucune écriture directe.
- `create_poll(conversation, question, options[], allow_multiple)` : mêmes règles d'envoi qu'un message (membre, pas de blocage en discussion privée). Les options vides et les doublons (insensibles à la casse) sont ignorés.
- `vote_poll(poll, option_ids[])` remplace ses votes (tableau vide = retirer son vote). Un seul choix si `allow_multiple` est faux. Refusé après la clôture ou la suppression du message.
- `close_poll(poll)` : réservé à l'auteur.
- `list_messages` renvoie `poll` (jsonb : question, options avec nombre de voix, votants et son propre choix, nombre de votants). Voter ou clore met à jour `messages.updated_at` pour le temps réel.
- La notification d'un sondage est « Sondage : question ».
- Tests : `017_polls.test.sql`.

## Statut « dispo » (implémenté)

Migration `20261225100000_user_statuses.sql`.

- `user_statuses` (PK `user_id`) : emoji, texte facultatif (≤ 80), date de fin (5 min à 7 jours). La table n'est lisible que par son auteur.
- `set_my_status(emoji, text, expires_at, notify_friends)` publie ou remplace le statut. Avec `notify_friends`, les **amis** (pas les simples co-membres) reçoivent une notification `friend_status`, au plus une toutes les 3 heures. La fonction renvoie le nombre d'amis prévenus. `clear_my_status()` efface le statut.
- `list_statuses()` renvoie les statuts en cours des relations (`are_connected` : amis et membres d'un groupe commun, hors blocage).
- Tâche pg_cron `purge-expired-statuses` (chaque heure) : suppression des statuts expirés.
- Tests : `018_user_statuses.test.sql`.

## Sorties : « Qui ramène quoi ? » (implémenté)

Migration `20261226100000_event_items.sql`.

- `event_items` : libellé (≤ 100), auteur, personne qui s'en charge (`assigned_to`), case cochée (`done`). 100 éléments au plus par sortie.
- Lecture et écriture réservées à l'organisateur et aux invités qui n'ont pas refusé (`is_expense_participant`). Aucune modification après l'annulation de la sortie.
- `add_event_item(event, label, assign_to_me)`, `claim_event_item(item, claim)` (on ne prend pas un élément déjà pris, on ne désiste que soi-même, et se désister décoche l'élément), `set_event_item_done(item, done)`, `delete_event_item(item)` (auteur ou organisateur), `list_event_items(event)`.
- Suppression d'un compte : `created_by` et `assigned_to` passent à `null`.
- Tests : `019_event_items.test.sql`.

## Alerte « position perdue » (implémenté)

Migration `20261227100000_location_lost.sql`.

- `live_positions.lost_notified_at` : coupure déjà signalée.
- Tâche pg_cron `check-lost-positions` (toutes les 5 min, fonction `check_lost_positions`) : quand un partage est actif mais qu'aucune position n'a été reçue depuis 15 min (`updated_at`), les destinataires reçoivent une notification `location_lost` « Position perdue ». Elle précise la batterie si elle était faible au dernier envoi. La personne elle-même est aussi prévenue (lien vers le partage). Il n'y a qu'une alerte par coupure.
- `update_live_position` remet `lost_notified_at` à zéro. Si une coupure avait été signalée, les destinataires reçoivent « Position retrouvée ». Un envoi plus ancien que la dernière position connue est ignoré et ne compte pas comme un retour.
- Côté app, une position est envoyée après 50 m de déplacement et au moins toutes les 4 min à l'arrêt (signal de vie), pour qu'un téléphone immobile ne passe pas pour éteint.
- Tests : `020_location_lost.test.sql`.

## Trajet « Je rentre » (implémenté)

Migration `20261228100000_trips.sql`.

- `trips` : un trajet repose sur un partage en direct (`share_id`, sans limite de durée), avec une destination (libellé, coordonnées) et une heure d'arrivée prévue. Il ne peut y en avoir qu'un actif par personne (index unique partiel). Lecture par l'auteur et les destinataires du partage, via la fonction d'aide `is_share_recipient` qui évite la récursion entre les politiques des partages.
- `start_trip(destination, lat, lng, minutes, recipient_ids, group_id)` : 5 à 720 minutes. La fonction réutilise `start_location_share`. Les notifications génériques du partage (« Position partagée », « Partage terminé ») sont remplacées par celles du trajet (type `trip`). Le paramètre de transaction `amigo.trip_share` désactive la première, et `notify_share_end` ignore les partages liés à un trajet.
- Arrivée : le trigger `live_positions_trip_arrival` détecte une position reçue à moins de 150 m de la destination (`private.distance_m`, haversine). L'arrivée peut aussi être déclarée avec `finish_trip(trip, true)`. Les destinataires sont prévenus et le partage s'arrête.
- `extend_trip(trip, minutes)` repousse l'heure prévue et réarme l'alerte de retard. `finish_trip(trip, false)` annule le trajet. Arrêter le partage depuis l'écran de partage annule aussi le trajet.
- Tâche pg_cron `check-trips` (toutes les 5 min) : 10 min après l'heure prévue, les destinataires reçoivent une alerte de retard avec la distance restante à vol d'oiseau, et la personne en route est relancée. Il n'y a qu'une alerte par échéance. Un trajet oublié depuis plus de 24 h est arrêté sans notification.
- `list_trips()` : trajets en cours (les siens et ceux qu'on suit, hors blocage), avec la distance restante.
- Les heures des notifications sont à l'heure de Paris.
- Tests : `021_trips.test.sql`.

## Bulle : position approximative temporaire (implémenté)

Migration `20261229100000_location_bubbles.sql`.

- `location_bubbles` (PK `user_id`) : centre, rayon (1, 3, 10 ou 25 km) et fin (1, 3 ou 6 h). Lisible par son seul auteur. `start_bubble(lat, lng, radius, hours)` décale le centre au hasard, jusqu'à la moitié du rayon. `stop_bubble()` éclate la bulle.
- Pendant une bulle, les destinataires ne reçoivent plus aucune coordonnée exacte :
  - la politique de `live_positions`, aussi appliquée par Realtime, exclut les personnes en bulle (`has_active_bubble`) ;
  - `get_visible_live_positions` renvoie le centre de la zone, avec `accuracy_m` égal au rayon, plus `bubble_radius_m` et `bubble_expires_at` ;
  - `list_trips` et l'alerte de retard n'indiquent plus la distance restante aux proches.
- La bulle éclate si une position reçue sort de la zone (trigger `live_positions_bubble_exit`) ou si un SOS est déclenché (trigger sur `sos_alerts`).
- Tâche pg_cron `purge-expired-bubbles` (toutes les 15 min).
- Tests : `022_location_bubbles.test.sql`.

## Performance (implémenté)

Migration `20261231100000_performance.sql`.

- Index sur les 18 clés étrangères qui n'en avaient pas (`messages.sender_id`, `expenses.paid_by`, `events.group_id`…). Les suppressions en cascade (compte, groupe, sortie) et les jointures n'imposent plus de parcours complet de table.
- 7 politiques RLS réécrites avec `(select auth.uid())` : la valeur est calculée une fois par requête au lieu d'une fois par ligne. Les règles d'accès sont inchangées.
- Le test `023_performance.test.sql` échoue si une clé étrangère non indexée ou un `auth.uid()` non enveloppé est ajouté plus tard.

## Historique des positions (implémenté)

Migration `20270101100000_location_history.sql`.

- Désactivé par défaut. `location_history_settings` (PK `user_id`) : la ligne existe seulement si l'historique est activé, avec `retention_days` (1, 7 ou 30) et `share_trail` (parcours visible par les destinataires d'un partage, faux par défaut). `set_location_history(enabled, retention_days, share_trail)` : désactiver efface l'historique et les réglages, raccourcir la durée efface les points trop anciens.
- `location_history` : un lieu par ligne avec `arrived_at` et `left_at`. Une position à moins de 100 m du dernier point, reçue moins de 30 min après, prolonge ce point au lieu d'en créer un. Les positions moins précises que 200 m et celles plus anciennes que le dernier point sont ignorées.
- Alimentation : trigger `live_positions_history` pendant un partage en direct, et `record_location_history(lat, lng, accuracy, recorded_at)` hors partage. Elle renvoie `false` si l'historique est désactivé, et l'app coupe alors le suivi.
- Lecture : la table n'est lisible que par son propriétaire. `list_location_history(user_id, from, to)` renvoie au plus 5000 points. Pour un proche, elle exige `share_trail`, un partage actif vers lui et l'absence de bulle, et ne renvoie que les points postérieurs au début de ce partage. `get_visible_live_positions` expose `trail_visible`.
- `clear_location_history()` efface les points. La tâche pg_cron `purge-location-history` (toutes les heures) applique la durée choisie. Les données sont incluses dans l'export RGPD et supprimées avec le compte.
- Tests : `024_location_history.test.sql`.

## Corrections de l'audit de sécurité

Migration `20270102100000_security_fixes.sql`.

- Historique : `location_history.in_bubble` marque les points enregistrés pendant une bulle. Ils ne sont jamais fusionnés avec les autres et `list_location_history` ne les renvoie qu'à leur propriétaire, même après la fin de la bulle. Sans utilisateur connecté, la fonction refuse.
- Liens d'invitation : un lien de groupe n'est valable que si son créateur est encore propriétaire ou administrateur du groupe (organisateur pour une sortie). `get_invite` le présente alors comme `revoked` et `accept_invite` le refuse. Quitter le groupe, en être retiré ou redevenir simple membre révoque ses liens.
- `delete_message` efface aussi `image_path` et le sondage du message, et renvoie le chemin de l'image : l'app supprime alors le fichier du bucket `chat-images`.
- `block_user` retire aussi, dans les deux sens, les contacts d'urgence, les destinataires d'une alerte SOS et ceux des check-ins.
- Les fonctions d'aide à deux personnes (`are_connected`, `are_friends`, `is_blocked_between`, `group_role_of`, `location_access_level`, `can_see_live_position`, `has_active_bubble`) ne sont plus exécutables depuis l'API : elles permettaient de savoir qui a bloqué qui ou qui partage sa position avec qui. Les politiques de `profiles` et `live_positions` utilisent `is_connected_with(other)` et `can_view_live_position(owner)`, qui ne concernent que l'utilisateur connecté.
- Tests : `025_security_fixes.test.sql`.

## Comptes verrouillés

Migration `20270103100000_locked_accounts.sql`.

- `locked_accounts` (PK `user_id`) : comptes de démonstration dont le mot de passe est public. Aucun accès depuis l'API. Remplie par `seed.sql` ; vide en production.
- Le trigger `protect_locked_accounts` sur `auth.users` refuse pour ces comptes tout changement de mot de passe, d'e-mail (y compris une demande en attente) ou de téléphone, ainsi que la suppression. La connexion et les métadonnées restent possibles.
- L'Edge Function `delete-account` répond `403 account_locked` avant de toucher aux fichiers.
- Tests : `026_locked_accounts.test.sql`.

## Notifications d'amitié

Migration `20270104100000_friend_notifications.sql`.

- Le trigger `friendships_notify` prévient le destinataire d'une demande (`friend_request`), puis l'autre personne quand l'amitié est acceptée (`friend_request_accepted`) : réponse, demande croisée ou lien d'invitation.
- Au plus une notification de demande par jour et par demandeur : annuler puis renvoyer ne relance pas la personne. Un refus ou une suppression ne prévient personne.
- Tests : `027_friend_notifications.test.sql`.
