# Amigo (`amigo-map`)

[![CI](https://github.com/Ayoubzaanouni/amigo-map/actions/workflows/ci.yml/badge.svg)](https://github.com/Ayoubzaanouni/amigo-map/actions/workflows/ci.yml)

Application mobile **Android et iOS** pour garder le contact avec des amis dispersés dans différentes villes et différents pays : savoir où chacun habite, les voir sur une carte, partager sa position (de façon permanente ou temporaire), organiser des sorties et en discuter.

> La confidentialité est le principe directeur : profil privé et localisation non partagée par défaut, autorisations explicites, niveau de précision choisi par chaque utilisateur.

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Architecture](#architecture)
- [Prérequis](#prérequis)
- [Installation](#installation)
- [Variables d'environnement](#variables-denvironnement)
- [Lancer le backend](#lancer-le-backend)
- [Lancer l'application (Android / iOS)](#lancer-lapplication)
- [Tests](#tests)
- [CI/CD](#cicd)
- [Compilation et déploiement](#compilation-et-déploiement)
- [Feuille de route](#feuille-de-route)

## Fonctionnalités

| Domaine                 | Ce que l'application permet                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Comptes                 | Inscription avec confirmation d'e-mail, connexion (e-mail, Google, Apple), mot de passe oublié, session chiffrée                                                                                                                                                                                                                                                                                                                                                                              |
| Profil                  | Prénom, nom, pseudo, description, photo (métadonnées GPS supprimées), profil privé ou public                                                                                                                                                                                                                                                                                                                                                                                                  |
| RGPD                    | Export de toutes ses données (JSON), suppression immédiate du compte                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Amis et groupes         | Demandes d'amis, groupes avec image et couleur, invitations, rôles (propriétaire, administrateurs), exclusion, départ                                                                                                                                                                                                                                                                                                                                                                         |
| Carte                   | Ville ou adresse précise de ses amis **selon leurs autorisations**, recherche d'un ami ou d'une ville, filtre par groupe, couleurs multi-groupes, itinéraire                                                                                                                                                                                                                                                                                                                                  |
| Partage de localisation | Autorisations explicites par personne ou par groupe, niveau ville ou précis, révocation immédiate                                                                                                                                                                                                                                                                                                                                                                                             |
| Position en direct      | Partage temporaire (15 min → 24 h ou jusqu'à l'arrêt) avec des personnes, des membres choisis ou un groupe, en temps réel, arrière-plan optionnel                                                                                                                                                                                                                                                                                                                                             |
| Sécurité entre amis     | Batterie visible pendant le partage en direct (alerte sous 15 %), alerte « position perdue » après 15 min sans nouvelles, trajet « Je rentre » (arrivée détectée, alerte de retard), bulle (zone approximative temporaire), historique des positions sur option (24 h à 30 jours, parcours visible par ses proches s'il est autorisé), check-ins « Je suis bien arrivé·e », demande de nouvelles, alerte SOS à ses contacts d'urgence (bouton 112), lieux avec alertes d'arrivée et de départ |
| Sorties                 | Création, invitations (personnes ou groupe), réponses Oui / Peut-être / Non, modification, annulation, rappels, liste « Qui ramène quoi ? »                                                                                                                                                                                                                                                                                                                                                   |
| Statut                  | « 🍻 Dispo pour un verre » jusqu'à ce soir : visible sur la carte et dans la liste d'amis, notification facultative aux amis, expiration automatique                                                                                                                                                                                                                                                                                                                                          |
| Chat                    | Messages privés, discussions de groupe, conversation automatique par sortie, temps réel, photos, réactions emoji, réponse à un message, sondages, non-lus, sourdine                                                                                                                                                                                                                                                                                                                           |
| Dépenses partagées      | Carnet par sortie (type Tricount) : dépenses, parts égales ou montants libres, soldes, remboursements suggérés et enregistrés                                                                                                                                                                                                                                                                                                                                                                 |
| Notifications           | Centre de notifications en temps réel, notifications push (Expo), préférences par type                                                                                                                                                                                                                                                                                                                                                                                                        |
| Mises à jour            | L'APK Android détecte une nouvelle version et propose de la télécharger                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Interface               | Thèmes clair et sombre, onglets natifs, états vides, de chargement et d'erreur, accessibilité                                                                                                                                                                                                                                                                                                                                                                                                 |

## Stack technique

| Couche         | Technologies                                                                    |
| -------------- | ------------------------------------------------------------------------------- |
| Mobile         | Expo SDK 58, React Native 0.88, TypeScript strict, Expo Router                  |
| État & données | TanStack Query, Zustand, React Hook Form, Zod                                   |
| Backend        | Supabase : PostgreSQL + RLS, Auth, Realtime, Storage, Edge Functions (Deno)     |
| Carte          | MapLibre React Native, tuiles OpenFreeMap, géocodage Photon/Nominatim via proxy |
| Notifications  | expo-notifications + Expo Push Service (FCM / APNs)                             |
| Qualité        | ESLint, Prettier, Jest + Testing Library, pgTAP                                 |
| CI/CD          | GitHub Actions, EAS Build (optionnel)                                           |

Justification des choix : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Architecture

Organisation par fonctionnalités (`src/features/*`) avec des couches internes (composants → hooks → services / repositories). Les écrans n'accèdent jamais directement à la base de données. Détails : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · modèle de données : [docs/DATABASE.md](docs/DATABASE.md) · sécurité : [docs/SECURITY.md](docs/SECURITY.md).

## Prérequis

| Outil                    | Version                | Usage                                 |
| ------------------------ | ---------------------- | ------------------------------------- |
| Node.js                  | 24 LTS (voir `.nvmrc`) | Outillage JS                          |
| npm                      | ≥ 11                   | Dépendances                           |
| Docker                   | récent                 | Supabase local                        |
| Android Studio + JDK 17  | —                      | Lancer sur émulateur/appareil Android |
| Xcode (macOS uniquement) | —                      | Lancer sur simulateur iOS             |

Sans Android Studio ni Xcode, vous pouvez installer l'APK produit par la CI (voir [CI/CD](#cicd)).

## Installation

```bash
git clone https://github.com/Ayoubzaanouni/amigo-map.git
cd amigo-map
nvm use            # Node 24
npm ci
cp .env.example .env.local
```

## Variables d'environnement

Fichier `.env.local` (non versionné). Seules les variables `EXPO_PUBLIC_*` sont embarquées dans l'application.

| Variable                                                                | Description                                                                                                        |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `APP_ENV`                                                               | `development` (défaut) ou `production` : change l'identifiant et le nom de l'app                                   |
| `EXPO_PUBLIC_SUPABASE_URL`                                              | URL de l'API Supabase                                                                                              |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`                                  | Clé publique `sb_publishable_…` (ou ancienne clé `anon` via `EXPO_PUBLIC_SUPABASE_ANON_KEY`), sécurisée par la RLS |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` / `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Optionnel : active « Continuer avec Google »                                                                       |
| `GOOGLE_IOS_URL_SCHEME`                                                 | Optionnel, build uniquement : schéma d'URL iOS de Google                                                           |

Sans configuration Supabase valide, l'application affiche un écran « Configuration manquante » explicite.

**Ne jamais** placer la clé `service_role` dans l'application.

## Lancer le backend

```bash
npx supabase start      # démarre PostgreSQL, Auth, Storage… dans Docker
npx supabase status     # affiche l'URL et la clé anon à copier dans .env.local
npx supabase db reset   # rejoue les migrations et les données de démo
```

Interfaces locales : Studio http://127.0.0.1:54323 · e-mails de test (Mailpit) http://127.0.0.1:54324.

**Comptes de démonstration** (créés par `supabase/seed.sql`, mot de passe `Amigo-demo-2026`) : `alice@example.com` (profil public), `bruno@example.com`, `chloe@example.com`, `david@example.com`. Ces comptes sont partagés : ils sont **verrouillés** (`public.locked_accounts`), personne ne peut changer leur mot de passe, leur e-mail ni les supprimer.

Les nouveaux comptes doivent confirmer leur e-mail : en local, ouvrez Mailpit et suivez le lien depuis l'appareil ou l'émulateur (le lien `127.0.0.1:54321` n'est joignable que depuis l'ordinateur : sur téléphone physique, configurez `EXPO_PUBLIC_SUPABASE_URL` et `auth.site_url` avec l'IP locale).

## Lancer l'application

L'application utilise des modules natifs (carte, localisation en arrière-plan) : elle nécessite un **development build**, Expo Go ne suffit pas.

```bash
npm run android   # compile et installe sur émulateur/appareil Android
npm run ios       # macOS uniquement : compile et lance le simulateur iOS
npm start         # relance seulement le serveur Metro si l'app est déjà installée
```

Sur un téléphone physique avec Supabase local, remplacez `127.0.0.1` par l'adresse IP de votre ordinateur dans `EXPO_PUBLIC_SUPABASE_URL`.

## Tests

```bash
npm run typecheck      # TypeScript
npm run lint           # ESLint
npm run format:check   # Prettier
npm test               # Jest (unitaires, services, composants)
npx supabase test db   # pgTAP : règles RLS et fonctions SQL
(cd supabase/functions && npx deno@2 test --allow-env)   # Edge Functions
```

## CI/CD

| Déclencheur      | Workflow               | Actions                                                                                         |
| ---------------- | ---------------------- | ----------------------------------------------------------------------------------------------- |
| Pull Request     | `ci.yml`               | Types, lint, format, tests Jest, export du bundle, Edge Functions (Deno), tests base de données |
| Merge sur `main` | `ci.yml` + `build.yml` | Vérifications + APK Android de test + build iOS simulateur (artefacts téléchargeables)          |
| Tag `vX.Y.Z`     | `release.yml`          | Release GitHub avec APK et AAB                                                                  |
| Manuel           | `eas-build.yml`        | Build signé EAS pour les stores                                                                 |

`main` est protégée : merge uniquement par Pull Request avec CI verte. Détails : [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Compilation et déploiement

Les **builds automatisés** (gratuits, sur GitHub Actions) sont distincts de la **publication sur les stores**, qui exige un compte Google Play (25 $ une fois) et un compte Apple Developer (99 $/an). Procédures complètes : [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Historique

Développement en 7 phases, chacune suivie par une milestone GitHub et livrée par Pull Requests : fondations → groupes → cartographie → localisation temps réel → sorties → chat → qualité et livraison. Voir les [Releases](https://github.com/Ayoubzaanouni/amigo-map/releases).

## Site web

https://ayoubzaanouni.github.io/amigo-map/ : téléchargement, politique de confidentialité, conditions d'utilisation, redirection des invitations.

## Confidentialité

[Politique de confidentialité](docs/PRIVACY.md) · [Conditions d'utilisation](docs/TERMS.md) · [Modération](docs/MODERATION.md) · [Sécurité](docs/SECURITY.md)

## Contribuer

Voir [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md).

## Licence

[MIT](LICENSE)
