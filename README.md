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

| Fonctionnalité                                                    | Statut  |
| ----------------------------------------------------------------- | ------- |
| Comptes (email/mot de passe, Google, Apple), profils, avatar      | Phase 1 |
| Suppression de compte et export des données (RGPD)                | Phase 1 |
| Groupes d'amis, invitations, rôles                                | Phase 2 |
| Carte des amis (ville ou adresse précise, selon autorisation)     | Phase 3 |
| Partage de position temporaire en temps réel                      | Phase 4 |
| Sorties : création, invitations, réponses, rappels, notifications | Phase 5 |
| Chat associé à chaque sortie                                      | Phase 6 |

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

| Variable                        | Description                                                                      |
| ------------------------------- | -------------------------------------------------------------------------------- |
| `APP_ENV`                       | `development` (défaut) ou `production` : change l'identifiant et le nom de l'app |
| `EXPO_PUBLIC_SUPABASE_URL`      | URL de l'API Supabase                                                            |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Clé publique `anon` (sécurisée par la RLS)                                       |

**Ne jamais** placer la clé `service_role` dans l'application.

## Lancer le backend

```bash
npx supabase start      # démarre PostgreSQL, Auth, Storage… dans Docker
npx supabase status     # affiche l'URL et la clé anon à copier dans .env.local
npx supabase db reset   # rejoue les migrations et les données de démo
```

Interfaces locales : Studio http://127.0.0.1:54323 · e-mails de test (Mailpit) http://127.0.0.1:54324.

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
```

## CI/CD

| Déclencheur      | Workflow               | Actions                                                                               |
| ---------------- | ---------------------- | ------------------------------------------------------------------------------------- |
| Pull Request     | `ci.yml`               | Types, lint, format, tests, export du bundle Android/iOS, tests base de données       |
| Merge sur `main` | `ci.yml` + `build.yml` | Vérifications + build Android (APK) + build iOS simulateur, artefacts téléchargeables |
| Tag `vX.Y.Z`     | `release.yml`          | Release GitHub avec APK/AAB                                                           |

Détails : [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Compilation et déploiement

Les **builds automatisés** (gratuits, sur GitHub Actions) sont distincts de la **publication sur les stores**, qui exige un compte Google Play (25 $ une fois) et un compte Apple Developer (99 $/an). Procédures complètes : [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Feuille de route

Développement en 7 phases, chacune suivie par une milestone GitHub : fondations → groupes → cartographie → localisation temps réel → sorties → chat → qualité et livraison.

## Contribuer

Voir [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md).

## Licence

[MIT](LICENSE)
