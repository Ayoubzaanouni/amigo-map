# Architecture

Ce document décrit l'architecture technique d'**Amigo** (dépôt `amigo-map`) et les raisons des choix effectués. Il doit être lu en premier par tout développeur qui reprend le projet.

## 1. Vue d'ensemble

```
┌──────────────────────────── Application mobile (Expo / React Native) ───────────────────────────┐
│  src/app (routes Expo Router)                                                                    │
│      │  compose                                                                                  │
│      ▼                                                                                           │
│  src/features/<feature>/components  ──▶  hooks (TanStack Query / Zustand)                        │
│                                              │                                                   │
│                                              ├──▶ services   (règles métier pures, testées)      │
│                                              └──▶ repositories (interface + impl. Supabase)      │
│                                                        │                                         │
│  src/lib/supabase (client unique, session chiffrée) ◀──┘                                         │
└────────────────────────────────────────────┬─────────────────────────────────────────────────────┘
                                             │ HTTPS (clé anon + JWT utilisateur)
┌────────────────────────────────────────────▼──────────────── Supabase ───────────────────────────┐
│  Auth (email, Google, Apple) · PostgreSQL + RLS · Realtime · Storage · Edge Functions (Deno)     │
│  Fonctions SQL (RPC) transactionnelles pour les opérations multi-tables                          │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
                 │ Edge Functions uniquement                              │
                 ▼                                                        ▼
       Géocodage (Photon / Nominatim)                         Expo Push Service → FCM / APNs
```

## 2. Choix technologiques

| Domaine         | Choix                                                          | Pourquoi                                                                                                                                |
| --------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Mobile          | Expo SDK 58, React Native, TypeScript strict                   | Une base de code Android + iOS, builds reproductibles (Continuous Native Generation), modules natifs possibles via _development builds_ |
| Navigation      | Expo Router (`src/app`), `NativeTabs`                          | Routage par fichiers, liens profonds natifs, onglets natifs                                                                             |
| Données serveur | TanStack Query                                                 | Cache, invalidation, états de chargement/erreur homogènes                                                                               |
| État global     | Zustand                                                        | Simple, sans boilerplate ; réservé à l'état client (session, préférences UI)                                                            |
| Formulaires     | React Hook Form + Zod                                          | Validation typée, schémas partagés entre formulaires et services                                                                        |
| Backend         | Supabase (PostgreSQL, Auth, Realtime, Storage, Edge Functions) | Open source, auto-hébergeable, modèle relationnel adapté, sécurité ligne à ligne (RLS) testable en SQL                                  |
| Carte           | MapLibre React Native + tuiles OpenFreeMap                     | Open source, sans clé ni quota ; fournisseur de tuiles interchangeable par configuration                                                |
| Géocodage       | Photon (repli Nominatim) via Edge Function proxy               | Respect des politiques d'usage (cache, débit), fournisseur interchangeable                                                              |
| Notifications   | expo-notifications + Expo Push Service                         | Gratuit, une seule API pour FCM et APNs                                                                                                 |
| Tests           | Jest (jest-expo) + Testing Library, pgTAP, Deno test           | Chaque couche testée avec l'outil natif de sa plateforme                                                                                |

### Pourquoi Supabase plutôt que Firebase ?

Les données du projet sont fortement relationnelles (groupes ↔ membres ↔ invitations ↔ partages de position). Les règles de confidentialité de la localisation (« ville » vs « précis », autorisations explicites, expiration) s'expriment directement en SQL dans des politiques RLS et se testent automatiquement avec pgTAP. Supabase est open source et peut être auto-hébergé si le plan gratuit ne suffit plus.

### Pourquoi MapLibre + OpenFreeMap ?

`react-native-maps` repose sur Google Maps sous Android (clé et quotas), Mapbox est payant au-delà de son quota. MapLibre est un fork open source de Mapbox GL. Le style de carte est une simple URL (`EXPO_PUBLIC_MAP_STYLE_URL`) : passer d'OpenFreeMap à MapTiler, Stadia ou un serveur auto-hébergé ne demande aucune modification de code. **Les serveurs de tuiles `tile.openstreetmap.org` ne sont jamais utilisés.**

## 3. Organisation du code

```
src/
├─ app/                 Routes Expo Router uniquement (aucune logique métier)
│  ├─ (auth)/           Écrans publics : connexion, inscription, mot de passe
│  ├─ (tabs)/           Navigation principale : carte, groupes, sorties, messages, profil
│  └─ _layout.tsx       Providers + garde d'authentification
├─ features/<feature>/  Une fonctionnalité = un dossier autonome
│  ├─ components/       Composants propres à la feature
│  ├─ hooks/            Hooks React (requêtes TanStack Query, mutations)
│  ├─ services/         Règles métier pures (sans React, sans réseau) → tests unitaires
│  ├─ repositories/     Accès aux données : interface + implémentation Supabase
│  ├─ schemas/          Schémas Zod (formulaires, validation des réponses)
│  ├─ types.ts          Types de domaine
│  └─ index.ts          API publique de la feature (seul point d'import depuis l'extérieur)
├─ components/ui/       Design system réutilisable
├─ lib/                 Client Supabase, QueryClient, stockage sécurisé, logger
├─ store/               Stores Zustand globaux
├─ theme/               Tokens de design, thèmes clair/sombre
├─ errors/              AppError + traduction centralisée des erreurs
├─ hooks/ utils/ constants/ types/
supabase/
├─ migrations/          SQL versionné (un fichier horodaté par évolution)
├─ functions/           Edge Functions Deno (+ _shared/)
├─ tests/               Tests pgTAP (RLS, fonctions SQL)
└─ seed.sql             Données de démonstration
```

### Règles de dépendance

1. Un écran (`src/app`) importe des features via leur `index.ts`, et le design system.
2. **Aucun écran ni composant n'importe `@supabase/supabase-js`** — règle ESLint `no-restricted-imports`.
3. Une feature n'importe pas les fichiers internes d'une autre feature (uniquement son `index.ts`).
4. Les services sont des fonctions pures : ils ne connaissent ni React ni Supabase.
5. Les repositories exposent une **interface TypeScript** ; l'implémentation Supabase est injectée par défaut et remplaçable par un faux dans les tests.

## 4. Design pattern retenu : feature slices + Repository

```ts
// features/groups/repositories/groups-repository.ts
export interface GroupsRepository {
  listMine(): Promise<Group[]>;
  create(input: CreateGroupInput): Promise<Group>;
}
export const groupsRepository: GroupsRepository = createSupabaseGroupsRepository(supabase);

// features/groups/hooks/use-groups.ts
export function useMyGroups() {
  return useQuery({ queryKey: groupKeys.mine(), queryFn: () => groupsRepository.listMine() });
}
```

- Les opérations qui touchent plusieurs tables (créer un groupe + membre propriétaire + conversation ; créer une sortie + invitations + chat) sont des **fonctions PostgreSQL (RPC)** exécutées dans une transaction. Elles revérifient l'autorisation côté serveur.
- Les **Edge Functions** ne sont utilisées que lorsqu'un secret ou un service externe est nécessaire : géocodage, envoi de push, suppression de compte, export des données.

## 5. Gestion des erreurs

- Toute erreur technique est convertie en `AppError` (`code`, `userMessage` en français, `cause`) par `toAppError()` dans `src/errors`.
- Les composants affichent `userMessage` via `ErrorState` ; le détail technique part dans le logger (jamais de coordonnées GPS dans les logs).

## 6. Environnements

|                   | development                                    | production                    |
| ----------------- | ---------------------------------------------- | ----------------------------- |
| `APP_ENV`         | `development`                                  | `production`                  |
| Identifiant d'app | `com.amigomap.app.dev`                         | `com.amigomap.app`            |
| Nom affiché       | Amigo Dev                                      | Amigo                         |
| Supabase          | local (Docker) ou projet cloud `amigo-map-dev` | projet cloud `amigo-map-prod` |

Seules les variables `EXPO_PUBLIC_*` sont embarquées dans l'application. La clé `anon` de Supabase est publique par conception : la sécurité repose sur la RLS. La clé `service_role` n'est utilisée que dans les Edge Functions et les secrets GitHub.

## 7. Points techniques délicats

### Précision de la localisation

La table `locations` n'est lisible que par son propriétaire. Les autres utilisateurs passent par la fonction `get_visible_locations()` qui calcule le niveau d'accès (`none` / `city` / `precise`) et renvoie `NULL` pour les colonnes précises si l'accès n'est que « ville ». Les coordonnées « ville » sont le centroïde fourni par le géocodeur, **jamais** un arrondi des coordonnées précises.

### Géolocalisation en arrière-plan

`expo-location` + `expo-task-manager`. Par défaut, le partage temps réel fonctionne au premier plan. L'arrière-plan est optionnel (permission « Toujours » sur iOS, service de premier plan avec notification persistante sur Android). Les systèmes peuvent suspendre l'application : l'interface affiche toujours l'heure de la dernière mise à jour et ne promet pas de suivi continu. Réglages économes : précision « Balanced », lecture toutes les ~30 s, envoi après ~50 m de déplacement ou, à l'arrêt, toutes les 4 min (signal de vie). Le serveur prévient les proches après 15 min sans aucune position (alerte « position perdue »).

### Temps réel

Supabase Realtime (`postgres_changes`, filtré par la RLS) pour les messages et les positions. Si la charge augmente, migration prévue vers les canaux _Broadcast_ privés (autorisation via RLS sur `realtime.messages`).

Les canaux sont ouverts **une seule fois** par `useRealtimeSync` (layout des onglets) : notifications, messages et positions en direct. Les écrans se contentent de lire le cache TanStack Query. Une notification reçue en temps réel rafraîchit les données qu'elle concerne (`queryRootsForNotification` : un trajet recharge les trajets, un SOS les alertes…). Les rafraîchissements périodiques ne servent donc que de secours : 2 min pour les SOS, et pour les positions et trajets seulement quand il y en a en cours.

## 8. Évolutivité

- Supabase peut être auto-hébergé (docker-compose) ou passé en offre payante sans changer de code.
- Fournisseurs de tuiles et de géocodage interchangeables par configuration / interface.
- Les features sont indépendantes : une nouvelle fonctionnalité = un nouveau dossier `src/features/*` + migrations.

## 9. Design system

Tous les écrans sont construits avec les composants de `src/components/ui` et le thème de `src/theme` :

| Élément                                                                        | Rôle                                                                                                                                           |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `tokens.ts`                                                                    | Palette brute, espacements (grille de 4), rayons, typographie, taille tactile minimale (44 pt)                                                 |
| `themes.ts`                                                                    | Couleurs **sémantiques** (`background`, `surface`, `text`, `primary`, `danger`…) pour les thèmes clair et sombre                               |
| `AppThemeProvider` / `useTheme()`                                              | Thème effectif = préférence utilisateur (`system` / `light` / `dark`, persistée) + thème du système ; synchronise aussi le thème de navigation |
| `AppText`, `Button`, `TextField`, `Card`, `Avatar`, `Icon`, `SegmentedControl` | Composants de base, accessibles (rôles, libellés, états)                                                                                       |
| `Screen`                                                                       | Conteneur d'écran : zone sûre, clavier, largeur max sur tablette                                                                               |
| `EmptyState`, `ErrorState`, `LoadingState`                                     | États vides (qui guident l'utilisateur), d'erreur (avec « Réessayer ») et de chargement                                                        |

Règles : aucune couleur codée en dur dans un écran ; une nouvelle icône s'ajoute au catalogue `ICONS` (SF Symbol iOS + Material Symbol Android) ; un `EmptyState` n'affiche un bouton que s'il déclenche une action réelle.

## 10. Authentification

```
Écran (src/app/(auth)/*) → hooks use-auth-actions (mutations TanStack Query)
                         → AuthRepository (Supabase Auth) ─┬─ e-mail / mot de passe
                                                           ├─ Google : SDK natif → ID token → signInWithIdToken
                                                           └─ Apple  : feuille native + nonce SHA-256 → signInWithIdToken
useAuthListener → useSessionStore (Zustand) → garde Stack.Protected du layout racine
```

| Sujet                     | Choix                                                                                                                                                                         |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Garde de navigation       | `Stack.Protected` : `(tabs)` si connecté, `(auth)` sinon ; `auth/callback` et `reset-password` toujours accessibles (cibles des liens e-mail)                                 |
| Flux des liens e-mail     | **PKCE** : le lien redirige vers `amigomap[-dev]://…?code=…`, l'app échange le code (`exchangeCodeForSession`). Le lien doit être ouvert sur l'appareil qui a fait la demande |
| Stockage de session       | `encryptedStorage` : clé AES-256 aléatoire dans SecureStore, session chiffrée (AES-CTR) dans AsyncStorage                                                                     |
| Rafraîchissement du jeton | Uniquement au premier plan (`startAutoRefresh` / `stopAutoRefresh` sur `AppState`)                                                                                            |
| Déconnexion               | Locale à l'appareil ; vide tout le cache TanStack Query                                                                                                                       |
| Inscription               | Pseudo + nom transmis en métadonnées, lus par le trigger SQL qui crée le profil ; même message de succès que l'adresse soit libre ou non (anti-énumération)                   |
| Connexion sociale         | Boutons affichés uniquement si le fournisseur est configuré (Google) ou disponible (Apple, iOS)                                                                               |
| Erreurs                   | `toAppError` traduit les codes Supabase Auth/PostgREST en messages français ; une annulation par l'utilisateur n'affiche rien                                                 |

## 11. Profil

| Sujet              | Choix                                                                                                                                                                              |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lecture / écriture | `ProfileRepository` (`src/features/profile`) ; cache TanStack Query `['profiles', userId]` mis à jour directement après chaque modification                                        |
| Photo de profil    | Sélecteur système (aucune permission requise), recadrage carré, redimensionnement 512 px, **réencodage JPEG qui supprime les métadonnées EXIF (dont la position GPS de la photo)** |
| Stockage           | `avatars/<user_id>/<uuid>.jpg` : nouveau nom à chaque changement (pas de problème de cache), ancien fichier supprimé ; si l'enregistrement échoue, le fichier envoyé est supprimé  |
| Navigation         | L'onglet Profil est une pile : `profile/index` (consultation) → `profile/edit` (édition)                                                                                           |
| Ville de résidence | Ajoutée en phase 3 avec le géocodage et la table `locations` (jamais dans `profiles`)                                                                                              |

## 12. Edge Functions

```
supabase/functions/
├─ deno.json              import map partagée (versions épinglées) + règles lint/fmt Deno
├─ _shared/               http.ts (réponses JSON, jeton Bearer), supabase.ts (clients admin / utilisateur)
├─ delete-account/        handler.ts (logique testable) · index.ts (branchement Supabase) · handler.test.ts
└─ export-data/           idem
```

- **Logique séparée de l'infrastructure** : `handler.ts` reçoit ses dépendances (récupération de l'utilisateur, accès Storage…) ; `index.ts` les fournit. Les tests Deno injectent des faux.
- **Double vérification de l'identité** : la passerelle (`verify_jwt`) puis la fonction (`auth.getUser(token)`).
- **Moindre privilège** : `export-data` lit avec le client de l'utilisateur (RLS appliquée) ; seule `delete-account` utilise `service_role`, pour supprimer l'utilisateur et ses fichiers.
- **Évolution** : chaque phase ajoute ses données à `export-data/index.ts` (`collect`) et ses buckets à `USER_FILE_BUCKETS`.

## 13. Données personnelles (RGPD)

| Droit               | Parcours dans l'app                             | Implémentation                                                                                                                                                    |
| ------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accès / portabilité | Profil → Données et confidentialité → Exporter  | `export-data` → fichier JSON partagé via la feuille système, supprimé du cache ensuite                                                                            |
| Effacement          | Profil → Données et confidentialité → Supprimer | confirmation native, `delete-account` (phrase `DELETE_MY_ACCOUNT` exigée) → fichiers Storage supprimés → `auth.users` supprimé → cascade SQL → déconnexion locale |

## 14. Groupes et amis (phase 2)

- Features `friends` (amitiés, recherche par pseudo exact) et `groups` (groupes, membres, invitations, rôles).
- `services/group-permissions.ts` reproduit les règles SQL pour n'afficher que les actions autorisées. Le serveur reste l'autorité, et ces règles sont testées des deux côtés : Jest et pgTAP.
- Toute mutation de groupe invalide la clé `['groups']` (listes, membres, invitations) : interface toujours cohérente, au prix de quelques requêtes en plus.
- `ActionSheet` (design system) remplace `Alert` pour les menus de plus de 3 actions (limite Android).
- Le traitement des images carrées (sélection, 512 px, JPEG sans EXIF) est mutualisé dans `src/services/images.ts` (avatars et groupes).

## 15. Carte et localisation (phase 3)

```
Écran Carte ── useVisibleLocations(groupe?) ──▶ RPC get_visible_locations (RLS + autorisations)
   │        └─ useMyGroups (couleurs, filtre)
   ├─ AmigoMap (MapLibre + style OpenFreeMap toujours clair, configurable)
   │    └─ FriendMarker : photo + un anneau par groupe commun (pointillé = ville, plein = adresse)
   ├─ Recherche : un ami (filtre local) ou une ville (Edge Function geocode)
   └─ FriendCard : ville, pays, adresse si autorisée, groupes communs, itinéraire

Ma localisation (/location) : ville (obligatoire) → adresse précise (facultative) → autorisations
```

| Sujet           | Choix                                                                                                                                                                                                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tuiles          | `EXPO_PUBLIC_MAP_STYLE_URL` / `_DARK`. Défaut : OpenFreeMap `liberty` / `dark` (gratuit, sans clé). **Jamais** `tile.openstreetmap.org`                                                                                                                                               |
| Géocodage       | Edge Function `geocode` : authentification, cache 30 jours, 30 requêtes/min/utilisateur, User-Agent identifiable, délai max de 8 s. Photon, puis Nominatim en secours (`GEOCODER_PHOTON_URL`, `GEOCODER_NOMINATIM_URL`). Côté app : saisie temporisée de 600 ms, 3 caractères minimum |
| Confidentialité | Les coordonnées « ville » viennent du géocodage de la ville, jamais de l'adresse. Changer de ville efface l'adresse précise                                                                                                                                                           |
| Multi-groupes   | Un anneau de couleur par groupe commun (3 maximum) + pastille indiquant le nombre de groupes                                                                                                                                                                                          |
| Itinéraire      | Uniquement pour une adresse précise autorisée : Plans (iOS) ou `geo:` (Android)                                                                                                                                                                                                       |

## 16. Partage de position en temps réel (phase 4)

```
Écran « Position en direct » ── start_location_share(destinataires | groupe, durée)
        │                                        │
        ▼                                        ▼
startTracking()                       location_shares + location_share_recipients
  ├─ autorisation « Toujours » → tâche système expo-task-manager (arrière-plan)
  └─ sinon → watchPositionAsync (app ouverte uniquement)
        │  lecture toutes les 30 s ; envoi après 50 m OU toutes les 4 min à l'arrêt (signal de vie)
        ▼
update_live_position() ── false si plus de partage actif
        │                    → record_location_history() si l'historique est activé
        │                    → sinon stopTracking()
        │
        ▼
live_positions (1 ligne / personne) ── trigger → location_history (si activé)
        │  Supabase Realtime (postgres_changes, filtré par la RLS)
        ▼
Carte des destinataires : marqueur « EN DIRECT », heure de dernière mise à jour, fin du partage
```

| Sujet         | Choix                                                                                                                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Durées        | 15 min, 30 min, 1 h, 3 h, 6 h, 12 h, 24 h ou « jusqu'à l'arrêt », vérifiées côté serveur                                                                                                                |
| Destinataires | Personnes choisies (amis ou co-membres), certains membres d'un groupe, ou un groupe entier (membres figés au démarrage)                                                                                 |
| Expiration    | Vérifiée à chaque lecture (`expires_at > now()`), donc immédiate. `pg_cron` purge toutes les 5 min les positions orphelines, les partages anciens et le cache de géocodage                              |
| Arrière-plan  | Optionnel. Android : service de premier plan avec notification. iOS : indicateur de localisation. Le système peut suspendre l'app : on affiche « peut-être ancienne » au-delà de 5 min sans mise à jour |
| Reprise       | `useTrackingSync` relance le suivi au premier plan si un partage est actif après un redémarrage, et l'arrête quand tout a expiré                                                                        |
| Temps réel    | Supabase Realtime sur `live_positions`, la RLS s'appliquant aux abonnés. Rafraîchissement de secours toutes les 30 s. Évolution possible : canaux Broadcast privés si la charge augmente                |

## 17. Sorties et notifications (phase 5)

```
Écran Sorties ── create_event / update_event / cancel_event / respond_to_event (RPC)
                      │ triggers SQL
                      ▼
               notifications (1 ligne par destinataire) ──Realtime──▶ cloche + centre de notifications
                      │ trigger → pg_net (asynchrone, si private.app_config est renseignée)
                      ▼
               Edge Function send-push (secret partagé) → préférences → appareils → Expo Push API → FCM / APNs
pg_cron (chaque minute) : rappels la veille et 1 h avant, fins de partages expirés, rétention 90 jours
```

| Sujet                    | Choix                                                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Destinataires            | `AudiencePicker` (feature `audience`), partagé avec le partage de position : des personnes (amis, certains membres d'un groupe) ou tout un groupe |
| Réponses                 | J'accepte / Peut-être / Je refuse. L'organisateur voit les compteurs et la liste des participants par statut                                      |
| Modification             | Lieu, horaire, informations. Les invités (hors refus) sont notifiés de ce qui a changé et les rappels sont réarmés si l'horaire change            |
| Notifications push       | Jeton Expo enregistré à la connexion (`register_device`). Sans projet EAS (`EAS_PROJECT_ID`), seules les notifications dans l'app fonctionnent    |
| Toucher une notification | `routeForNotification(data)` ouvre la sortie, le groupe, la conversation ou la carte                                                              |
| Préférences              | Un interrupteur par type (10 types) : coupe le push, la notification reste dans l'app                                                             |

## 18. Chat des sorties (phase 6)

```
create_event ──trigger──▶ conversations (1 par sortie) + organisateur membre
invite_to_event ─trigger─▶ invité ajouté comme membre
respond_to_event / changement / annulation ─trigger─▶ message système dans la conversation
send_message (RPC, membres) ─▶ messages ──Realtime (RLS)──▶ écran de conversation + liste + badge
                                    └──trigger──▶ notification (sauf sourdine, 1 non lue max par conversation)
```

| Sujet        | Choix                                                                                                                                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Liste        | `useInfiniteQuery` : pages de 50 messages, `FlatList` inversée, séparateurs de jour, regroupement par auteur                                                                                          |
| Temps réel   | Abonnement `postgres_changes` filtré par conversation, puis invalidation et marquage comme lu. La liste des conversations s'actualise elle aussi en temps réel                                        |
| Photos       | Bucket **privé** `chat-images/<conversation>/<auteur>/<uuid>.jpg`, URL signées d'une heure, 1280 px maximum, sans EXIF                                                                                |
| Suppression  | Un message supprimé par son auteur reste affiché « Message supprimé », sans contenu. La suppression d'un compte efface ses messages et ses photos. La suppression d'une sortie efface la conversation |
| Conservation | La conversation reste accessible après la sortie, jusqu'à la suppression volontaire de la sortie par l'organisateur                                                                                   |
| Sourdine     | Par conversation : aucune notification, les non-lus restent comptés                                                                                                                                   |

## 19. Invitations par QR code et par lien

```
InviteSheet ── create_invite_link(friend | group | event) ──▶ jeton aléatoire 128 bits (7 jours, réutilisé, révocable)
   │  QR code (react-native-svg) + lien https://…/invite/?t=<jeton>&s=<schéma> (Partager, Copier)
   │  → page GitHub Pages (docs/invite/) qui ouvre amigomap://invite/<jeton> ou propose le téléchargement
   ▼
Scanner (expo-camera) ou ouverture du lien ──▶ écran invite/[token]
   ├─ déconnecté : jeton mémorisé → reprise automatique après connexion
   └─ get_invite (aperçu, aucun effet) → bouton « Accepter » → accept_invite
          friend : amitié acceptée · group : membre · event : invité (réponse à donner) + conversation
```

| Sujet           | Choix                                                                                                                                                                                                                                     |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Qui peut créer  | Lien ami : soi-même. Groupe : administrateurs. Sortie : organisateur, si la sortie est prévue                                                                                                                                             |
| Sécurité        | Jeton non devinable, table sans accès direct, aperçu explicite avant acceptation, « Nouveau lien » révoque l'ancien                                                                                                                       |
| Confidentialité | Rejoindre un groupe ne partage jamais SA localisation. On voit celle des membres qui ont autorisé ce groupe                                                                                                                               |
| Lien            | Schéma de l'app (`amigomap://`). Sans domaine web, un lien collé dans certaines messageries n'est pas cliquable : le QR code reste la voie la plus fiable. Évolution possible : une page web de redirection (Universal Links / App Links) |

## 20. Modération : signaler et bloquer

- **Feature `moderation`** : `ReportSheet` (motif, précisions, « bloquer aussi ») et `useModerationActions`, qui ajoute « Signaler » et « Bloquer » aux feuilles d'actions existantes. Accessible depuis un message (appui long), un membre de groupe ou un ami. La liste des personnes bloquées est dans Profil → Données et confidentialité.
- **Serveur** : `user_blocks`, `user_reports`, `messages.hidden_at`. Le blocage est appliqué :
  1. dans les fonctions de visibilité (`are_connected`, `location_access_level`, `can_see_live_position`, `list_messages`, notifications de messages) ;
  2. par des triggers `before insert` sur les amitiés (refus), les invitations et les destinataires de partage (personne ignorée). Toutes les voies d'entrée sont ainsi couvertes, y compris les liens d'invitation.
- Procédure de traitement des signalements : [MODERATION.md](MODERATION.md).

## 21. Mises à jour de l'application (APK)

```
Lancement de l'app (Android, canal « github ») ── au plus toutes les 6 h ──▶ API GitHub /releases/latest
        │  compareVersions(tag, version installée) + APK de la bonne variante
        │  (amigo-dev-vX.apk pour « Amigo Dev », amigo-vX.apk pour « Amigo »)
        ▼
UpdatePrompt : « Télécharger la mise à jour » → le navigateur télécharge l'APK → installation par-dessus
Profil → Application : version installée + « Rechercher une mise à jour »
```

| Sujet                   | Choix                                                                                                                                                                                                                                           |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Canal                   | `UPDATE_CHANNEL` (dans `app.config.ts`, `extra.updateChannel`). `github` par défaut, pour les APK des releases. `store` pour les builds EAS de production : Google Play interdit l'auto-mise à jour hors Play, et c'est le store qui met à jour |
| Installation par-dessus | `versionCode` Android et `buildNumber` iOS sont dérivés de la version (1.2.0 donne 10200), et la clé de signature est identique d'une release à l'autre                                                                                         |
| « Plus tard »           | Masque cette version précise ; la suivante sera proposée                                                                                                                                                                                        |
| Architecture            | L'APK est choisi selon le processeur (`Device.supportedCpuArchitectures`) : `amigo-vX.apk` en 64 bits (par défaut), `amigo-vX-armv7.apk` en 32 bits                                                                                             |
| iOS                     | Pas de proposition : les mises à jour passent par TestFlight ou l'App Store                                                                                                                                                                     |

## 22. Dépenses partagées (type Tricount)

Feature `src/features/expenses` ; écrans `events/[eventId]/expenses/{index,new,[expenseId]}`. On y accède par le bouton « Dépenses partagées » de la sortie.

| Sujet    | Choix                                                                                                                                                                         |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Montants | Entiers en centimes de bout en bout, donc aucune erreur d'arrondi. Saisie au format français (`parseAmount` : « 12,50 ») et affichage avec `Intl.NumberFormat('fr-FR')`       |
| Devise   | Une par carnet, choisie à la création. Pas de conversion (choix assumé : une sortie a une devise)                                                                             |
| Règles   | Côté serveur (fonctions SQL) : participants valides, parts dont la somme égale le total, montants positifs. Le formulaire valide la même chose pour donner un retour immédiat |
| Soldes   | Calculés en SQL (source de vérité) ; les remboursements suggérés sont calculés dans l'app, par une fonction pure testée                                                       |
| Paiement | Amigo ne transfère pas d'argent. On marque « Remboursé » une fois le virement fait par un autre moyen                                                                         |
