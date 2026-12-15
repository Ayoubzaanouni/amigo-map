# Déploiement

## 1. Builds automatisés ≠ publication sur les stores

|                | Builds automatisés (GitHub Actions)                        | Builds signés pour les stores (EAS)                | Publication                                |
| -------------- | ---------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------ |
| Déclencheur    | Merge sur `main`, tag `vX.Y.Z`                             | Manuel (workflow « EAS Build » ou `eas build`)     | Manuelle (`eas submit` ou consoles)        |
| Coût           | Gratuit (dépôt public : minutes illimitées, macOS inclus)  | Quota gratuit mensuel limité, file d'attente lente | Google Play 25 $ (une fois), Apple 99 $/an |
| Comptes requis | Aucun                                                      | Compte Expo (gratuit) + Apple Developer pour iOS   | Google Play Console, App Store Connect     |
| Résultat       | APK/AAB signés avec la clé de debug, `.app` simulateur iOS | APK/AAB/IPA signés avec les clés de production     | App disponible aux testeurs / au public    |
| Usage          | Tester sur Android, vérifier que tout compile              | Distribution interne, TestFlight, stores           |                                            |

> Les binaires produits par GitHub Actions **ne peuvent pas être publiés** sur Google Play ni sur l'App Store : ils sont signés avec une clé de debug (Android) ou non signés (iOS simulateur).

## 2. Environnements

|                      | development                            | production                     |
| -------------------- | -------------------------------------- | ------------------------------ |
| Supabase             | local ou projet cloud `amigo-map-dev`  | projet cloud `amigo-map-prod`  |
| `APP_ENV`            | `development`                          | `production`                   |
| Identifiant de l'app | `com.amigomap.app.dev` (« Amigo Dev ») | `com.amigomap.app` (« Amigo ») |
| Schéma de lien       | `amigomap-dev://`                      | `amigomap://`                  |

Les deux variantes peuvent être installées en même temps sur un téléphone.

### Projets Supabase Cloud

| Environnement | Projet           | Référence              | Région              | Site URL / Redirect URLs                |
| ------------- | ---------------- | ---------------------- | ------------------- | --------------------------------------- |
| development   | `amigo-map-dev`  | `erogrexclqgokmkjhqos` | Paris (`eu-west-3`) | `amigomap-dev://` / `amigomap-dev://**` |
| production    | `amigo-map-prod` | `vieykdspphzyqduopxub` | Paris (`eu-west-3`) | `amigomap://` / `amigomap://**`         |

Les deux projets ont : les migrations appliquées (sans données de démo), les Edge Functions déployées, la confirmation d'e-mail obligatoire et la politique de mot de passe (8 caractères, lettres et chiffres). Les mots de passe des bases ne sont stockés nulle part dans le dépôt.

> **SMTP obligatoire avant d'inviter des testeurs** : le service d'e-mail intégré de Supabase n'envoie qu'aux membres de l'organisation Supabase et avec un débit très faible. Configurer un SMTP (ex. Brevo, gratuit jusqu'à 300 e-mails/jour) dans **Authentication → Emails → SMTP Settings** de chaque projet.

## 3. Workflows GitHub Actions

| Fichier         | Déclencheur               | Contenu                                                                                    |
| --------------- | ------------------------- | ------------------------------------------------------------------------------------------ |
| `ci.yml`        | Pull Request, push `main` | TypeScript, ESLint, Prettier, Jest, export du bundle, Edge Functions (Deno), pgTAP + types |
| `build.yml`     | push `main`, manuel       | APK Android de test (variante dev) + `.app` iOS simulateur, artefacts conservés 30 jours   |
| `release.yml`   | tag `vX.Y.Z`              | APK + AAB de production, Release GitHub avec notes générées                                |
| `eas-build.yml` | manuel                    | Build EAS signé (profil et plateforme au choix)                                            |

### Récupérer et installer l'APK de test

1. GitHub → **Actions** → « Builds natifs » → dernière exécution sur `main`.
2. Télécharger l'artefact `amigo-dev-android-<sha>` (zip contenant `app-release.apk`).
3. Sur le téléphone Android : autoriser l'installation depuis cette source, puis ouvrir l'APK.

### Tester le build iOS (macOS)

Télécharger `amigo-dev-ios-simulator-<sha>`, décompresser, puis :

```bash
xcrun simctl install booted AmigoDev.app
```

Installer sur un iPhone réel nécessite un compte Apple Developer (build EAS `development` ou `preview`).

## 4. Secrets GitHub

À créer dans **Settings → Secrets and variables → Actions** (ou `gh secret set NOM`). Aucun n'est obligatoire pour que la CI passe ; sans eux, l'app compilée affiche « Configuration manquante ».

| Secret                                                                  | Utilisé par                | Contenu                                         |
| ----------------------------------------------------------------------- | -------------------------- | ----------------------------------------------- |
| `DEV_SUPABASE_URL`, `DEV_SUPABASE_PUBLISHABLE_KEY`                      | `build.yml`                | Projet Supabase de développement (clé publique) |
| `PROD_SUPABASE_URL`, `PROD_SUPABASE_PUBLISHABLE_KEY`                    | `release.yml`              | Projet Supabase de production (clé publique)    |
| `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_IOS_URL_SCHEME` | `build.yml`, `release.yml` | Connexion Google (optionnelle)                  |
| `EXPO_TOKEN`                                                            | `eas-build.yml`            | Jeton d'accès Expo (expo.dev → Access tokens)   |
| `EAS_PROJECT_ID`, `GOOGLE_SERVICES_JSON`                                | `build.yml`, `release.yml` | Notifications push (§ 10)                       |

Les clés « publishable » sont publiques par nature (embarquées dans l'app, protégées par la RLS). **Ne jamais** mettre une clé `sb_secret_…` / `service_role` dans les secrets de build mobile.

## 5. Versions et release

La version est définie **uniquement** dans `package.json` (lue par `app.config.ts`). Les numéros de build (`versionCode` Android, `buildNumber` iOS) sont gérés par EAS (`appVersionSource: remote`, `autoIncrement`).

```bash
git switch -c chore/release-0.2.0
npm version 0.2.0 --no-git-tag-version   # met à jour package.json et package-lock.json
git commit -am "chore(release): v0.2.0" && git push -u origin HEAD
# … PR, CI verte, merge sur main …
git switch main && git pull
git tag v0.2.0 && git push origin v0.2.0   # déclenche release.yml
```

Le workflow vérifie que le tag correspond à la version de `package.json`. Il publie `amigo-vX.apk` (production, 64 bits), `amigo-vX-armv7.apk` (production, anciens téléphones 32 bits), `amigo-vX.aab` (Google Play) et les mêmes APK de test `amigo-dev-vX[-armv7].apk` (serveur de dev et comptes de démo). Les APK sont **découpés par architecture** (`ANDROID_ABI_SPLITS=1`, plugin `plugins/with-abi-splits.js`) : environ 55 Mo au lieu d'environ 165 Mo. **Ne pas renommer ces fichiers** : l'application s'en sert pour se proposer la mise à jour (voir ARCHITECTURE § 21), et le nom sans suffixe reste celui attendu par les versions 1.2 à 1.4. Convention [SemVer](https://semver.org/lang/fr/) : majeure = rupture, mineure = fonctionnalité, correctif = bug.

## 6. EAS Build (binaires signés)

Configuration : `eas.json` (profils `development`, `preview`, `production`).

Mise en place (une fois) :

```bash
npx eas-cli@latest login
npx eas-cli@latest init          # crée le projet Expo et ajoute son identifiant à la config
npx eas-cli@latest credentials   # génère/gère les clés de signature (Android keystore, certificats Apple)
```

Puis créer le secret `EXPO_TOKEN` et lancer le workflow « EAS Build », ou en local :

```bash
npx eas-cli@latest build --profile preview --platform android      # APK interne
npx eas-cli@latest build --profile production --platform all       # AAB + IPA pour les stores
```

Variables d'environnement côté EAS : les définir dans expo.dev → Project → Environment variables (environnements `development`, `preview`, `production`) : `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, etc.

**Quotas gratuits** : le plan gratuit d'EAS inclut un nombre limité de builds par mois (de l'ordre de quelques dizaines, iOS compris) avec une file d'attente basse priorité. Vérifier les valeurs à jour sur https://expo.dev/pricing. Alternative gratuite illimitée : `eas build --local` sur sa propre machine (macOS requis pour iOS).

## 7. Publication sur Google Play

1. Créer un compte Google Play Console (25 $, une fois) et l'application `com.amigomap.app`.
2. Remplir la fiche : description, captures, icône, **politique de confidentialité** (URL publique obligatoire), questionnaire de classification, section **Sécurité des données** (déclarer : e-mail, nom, photos, localisation approximative/précise, messages ; chiffrement en transit ; suppression du compte possible).
3. Premier envoi : `eas build --profile production --platform android` puis importer l'AAB manuellement dans **Tests internes**.
4. Envois suivants automatisables : créer un compte de service Google Cloud avec accès à la Play Console, enregistrer sa clé JSON dans EAS, puis `eas submit --platform android --profile production` (piste `internal` configurée dans `eas.json`).
5. Promouvoir : tests internes → fermés → production. Les nouveaux comptes développeur personnels doivent d'abord mener un test fermé (règle Google en vigueur : vérifier les exigences actuelles).

## 8. Publication sur l'App Store

1. S'inscrire à l'Apple Developer Program (99 $/an).
2. App Store Connect → créer l'app avec le bundle `com.amigomap.app`.
3. `eas build --profile production --platform ios` (EAS crée certificats et profils de provisionnement).
4. `eas submit --platform ios --profile production` → l'IPA arrive dans **TestFlight**.
5. Compléter la fiche : captures, **étiquettes de confidentialité** (données collectées et finalités), URL de politique de confidentialité, compte de démonstration pour la revue Apple.
6. Points de revue spécifiques : « Sign in with Apple » proposé (fait), suppression de compte dans l'app (fait), justification des permissions de localisation (phase 4).

## 9. Backend : Supabase Cloud

```bash
npx supabase login
npx supabase link --project-ref <ref-du-projet>
npx supabase db push            # applique les migrations
npx supabase functions deploy   # déploie toutes les Edge Functions
```

Ne jamais exécuter `supabase/seed.sql` en production.

Sur le projet de développement, les comptes de démonstration (mot de passe public) doivent figurer dans `public.locked_accounts`. Le seed les y ajoute ; sur un projet seedé avant cette table, exécuter une fois dans l'éditeur SQL :

```sql
insert into public.locked_accounts (user_id)
select id from auth.users
where email in ('alice@example.com', 'bruno@example.com', 'chloe@example.com', 'david@example.com')
on conflict do nothing;
```

### Authentification

Tableau de bord Supabase (**Authentication → URL Configuration**) :

- **Site URL** : `amigomap://` (projet dev : `amigomap-dev://`)
- **Redirect URLs** : `amigomap://**` (projet dev : `amigomap-dev://**`)

**Authentication → Providers → Email** : laisser « Confirm email » activé et appliquer la même politique de mot de passe qu'en local (8 caractères, lettres et chiffres). Configurer un SMTP (ex. Brevo, gratuit jusqu'à 300 e-mails/jour) : le SMTP intégré de Supabase est limité à quelques e-mails par heure.

### Connexion Google (optionnelle)

1. Console Google Cloud → **APIs & Services → Credentials** : créer trois identifiants OAuth « Web », « iOS » (bundle `com.amigomap.app`) et « Android » (package `com.amigomap.app` + empreinte SHA-1 du certificat de signature : `eas credentials`).
2. Supabase → **Authentication → Providers → Google** : activer, renseigner l'ID client Web et son secret, cocher « Skip nonce check » (exigé pour le SDK natif iOS).
3. Secrets/variables de build : `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `GOOGLE_IOS_URL_SCHEME` (ID client iOS inversé : `com.googleusercontent.apps.…`).

### Connexion Apple (iOS)

1. Apple Developer → **Identifiers** : activer « Sign in with Apple » pour `com.amigomap.app`.
2. Supabase → **Authentication → Providers → Apple** : activer, renseigner `com.amigomap.app` (et `com.amigomap.app.dev`) dans « Client IDs ».

### Edge Functions

Elles utilisent uniquement les variables fournies automatiquement par Supabase (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) : aucun secret à configurer à ce stade.

Tests locaux (Deno via npx, aucune installation globale) :

```bash
cd supabase/functions
npx deno@2 test --allow-env
```

### Limites du plan gratuit Supabase

2 projets actifs (dev + prod), 500 Mo de base de données, 1 Go de stockage, ~50 000 utilisateurs actifs mensuels, **mise en pause après 7 jours d'inactivité** (réactivation manuelle depuis le tableau de bord). Vérifier les valeurs à jour sur https://supabase.com/pricing.

## 10. Notifications push

1. **Projet EAS** (gratuit) : `npx eas-cli@latest init`, puis définir `EAS_PROJECT_ID` dans les variables de build (GitHub Secret `EAS_PROJECT_ID` et variables EAS).
2. **Android** : créer un projet Firebase avec deux applications Android (`com.amigomap.app` et `com.amigomap.app.dev`), télécharger `google-services.json` (il contient les deux), enregistrer son contenu dans le secret GitHub `GOOGLE_SERVICES_JSON` (`gh secret set GOOGLE_SERVICES_JSON < google-services.json`) et, pour EAS, dans une variable de type fichier du même nom, puis importer la clé de compte de service FCM V1 dans EAS (`eas credentials` → Android → FCM V1).
3. **iOS** : compte Apple Developer requis ; EAS génère la clé APNs (`eas credentials` → iOS → Push Notifications).
4. **Supabase** (pour chaque projet) :
   ```bash
   npx supabase secrets set PUSH_WEBHOOK_SECRET=$(openssl rand -hex 32) --project-ref <ref>
   # optionnel, renforce la sécurité des envois :
   npx supabase secrets set EXPO_ACCESS_TOKEN=<jeton expo.dev> --project-ref <ref>
   ```
   Puis dans l'éditeur SQL du projet :
   ```sql
   insert into private.app_config (key, value) values
     ('functions_url', 'https://<ref>.supabase.co/functions/v1'),
     ('push_webhook_secret', '<la même valeur que PUSH_WEBHOOK_SECRET>')
   on conflict (key) do update set value = excluded.value;
   ```

Sans ces étapes, l'app fonctionne avec le centre de notifications intégré (temps réel), sans push.

## 11. Géocodage en production

Les services publics **Photon** et **Nominatim** refusent (HTTP 403) les requêtes venant des adresses IP partagées des hébergeurs cloud, dont Supabase Edge Functions. Constaté le 9 décembre 2026.

**Recommandé** : créer une clé gratuite [LocationIQ](https://locationiq.com) (données OpenStreetMap, 5 000 requêtes/jour) puis :

```bash
npx supabase secrets set GEOCODER_LOCATIONIQ_KEY=<clé> --project-ref <ref>
```

L'Edge Function `geocode` l'utilise alors en priorité, avec le cache de 30 jours et la limitation de débit.

**Sans clé** : la fonction répond 503, et l'application bascule automatiquement sur une recherche Photon **directement depuis le téléphone** (`searchPhotonDirect`). La recherche fonctionne, mais sans cache serveur, et Photon voit l'adresse IP du téléphone (mentionné dans `docs/PRIVACY.md`).

## 12. Site web public (GitHub Pages)

Le dossier `docs/` de la branche `main` est publié sur **https://ayoubzaanouni.github.io/amigo-map/** (Settings → Pages → _Deploy from a branch_ → `main` / `docs`) :

| Page                            | Usage                                                                                                                                           |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `/` (`docs/index.md`)           | Présentation, téléchargement de l'APK                                                                                                           |
| `/PRIVACY.html`, `/TERMS.html`  | Politique de confidentialité et conditions d'utilisation : **URL à déclarer dans Google Play et App Store Connect**, liens ouverts depuis l'app |
| `/invite/?t=<jeton>&s=<schéma>` | Redirection des liens d'invitation vers l'application                                                                                           |

La documentation technique est exclue de la publication (`docs/_config.yml`). Pour un domaine personnel, définir `EXPO_PUBLIC_WEB_BASE_URL` et configurer le domaine dans GitHub Pages.
