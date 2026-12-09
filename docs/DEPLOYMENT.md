# Déploiement

> Ce document est complété au fil des phases. La partie builds natifs et publication sur les stores est détaillée dans la PR `ci/native-builds` (phase 1).

## Builds automatisés vs publication

|                | Builds automatisés                            | Publication sur les stores                             |
| -------------- | --------------------------------------------- | ------------------------------------------------------ |
| Où             | GitHub Actions (gratuit pour un dépôt public) | Google Play Console, App Store Connect                 |
| Comptes requis | Aucun                                         | Google Play (25 $ une fois), Apple Developer (99 $/an) |
| Résultat       | APK/AAB Android, build iOS pour simulateur    | Application disponible aux testeurs/au public          |

## Environnements

|           | development                           | production                    |
| --------- | ------------------------------------- | ----------------------------- |
| Supabase  | local ou projet cloud `amigo-map-dev` | projet cloud `amigo-map-prod` |
| `APP_ENV` | `development`                         | `production`                  |

## Backend : déployer les migrations sur Supabase Cloud

```bash
npx supabase login
npx supabase link --project-ref <ref-du-projet>
npx supabase db push            # applique les migrations
npx supabase functions deploy   # déploie toutes les Edge Functions (delete-account, export-data…)
```

## Secrets GitHub

| Secret                                        | Usage                   |
| --------------------------------------------- | ----------------------- |
| `DEV_SUPABASE_URL`, `DEV_SUPABASE_ANON_KEY`   | Builds de développement |
| `PROD_SUPABASE_URL`, `PROD_SUPABASE_ANON_KEY` | Builds de production    |

## Authentification en production

Dans le tableau de bord Supabase du projet (**Authentication → URL Configuration**) :

- **Site URL** : `amigomap://`
- **Redirect URLs** : `amigomap://**` (et `amigomap-dev://**` pour le projet de développement)

Dans **Authentication → Providers → Email** : laisser « Confirm email » activé. Configurer un SMTP (ex. Brevo, gratuit jusqu'à 300 e-mails/jour) : le SMTP intégré de Supabase est limité à quelques e-mails par heure.

### Connexion Google (optionnelle)

1. Console Google Cloud → **APIs & Services → Credentials** : créer trois identifiants OAuth « Web », « iOS » (bundle `com.amigomap.app`) et « Android » (package `com.amigomap.app` + empreinte SHA-1 du certificat de signature).
2. Supabase → **Authentication → Providers → Google** : activer, renseigner l'ID client Web et son secret, cocher « Skip nonce check » (exigé pour le SDK natif iOS).
3. Variables de build : `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `GOOGLE_IOS_URL_SCHEME` (ID client iOS inversé : `com.googleusercontent.apps.…`).

### Connexion Apple (iOS)

Nécessite le compte Apple Developer (99 $/an).

1. Apple Developer → **Identifiers** : activer « Sign in with Apple » pour `com.amigomap.app`.
2. Supabase → **Authentication → Providers → Apple** : activer, renseigner `com.amigomap.app` (et `com.amigomap.app.dev`) dans « Client IDs ».

Le bouton n'apparaît que sur les appareils iOS compatibles.

## Edge Functions

Les fonctions utilisent uniquement les variables fournies automatiquement par Supabase (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) : aucun secret à configurer pour la phase 1.

```bash
npx supabase functions deploy delete-account
npx supabase functions deploy export-data
```

Tests locaux (Deno via npx, aucune installation globale) :

```bash
cd supabase/functions
npx deno@2 test --allow-env
```
