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
npx supabase functions deploy   # déploie les Edge Functions
```

## Secrets GitHub

| Secret                                        | Usage                   |
| --------------------------------------------- | ----------------------- |
| `DEV_SUPABASE_URL`, `DEV_SUPABASE_ANON_KEY`   | Builds de développement |
| `PROD_SUPABASE_URL`, `PROD_SUPABASE_ANON_KEY` | Builds de production    |
