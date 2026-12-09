# Contribuer

## Flux de travail (GitHub Flow)

1. Partir de `main` à jour : `git switch main && git pull`.
2. Créer une branche : `feat/<sujet>`, `fix/<sujet>`, `chore/<sujet>`, `docs/<sujet>`, `ci/<sujet>`.
3. Commits au format [Conventional Commits](https://www.conventionalcommits.org/fr/) : `feat(groups): invitation par pseudo`.
4. Ouvrir une Pull Request (le modèle se remplit automatiquement), liée à une issue et à la milestone de la phase.
5. La CI doit être verte (`Qualité`, `Compilation du bundle`, `Tests base de données`).
6. Merge en **squash** ; la branche est supprimée.

`main` est protégée : pas de push direct, CI obligatoire.

## Avant de pousser

```bash
npm run typecheck
npm run lint
npm run format:check   # ou npm run format pour corriger
npm test
npx supabase test db   # si la PR touche au backend
```

## Conventions de code

- **TypeScript strict**, pas de `any` (utiliser `unknown` + validation Zod).
- Fichiers et dossiers en `kebab-case` (`group-card.tsx`), composants en `PascalCase`, hooks `useXxx`.
- Un fichier = une responsabilité ; au-delà de ~200 lignes, découper.
- Pas de logique métier dans les composants : elle va dans `services/` (fonctions pures testées).
- Pas d'accès Supabase hors `repositories/` et `src/lib/supabase` (règle ESLint).
- Les textes de l'interface sont en français ; le code (noms) en anglais.
- Toute nouvelle table : migration + RLS + tests pgTAP + mise à jour de `docs/DATABASE.md`.

## Ajouter une fonctionnalité

1. Créer `src/features/<nom>/` avec `types.ts`, `schemas/`, `services/`, `repositories/`, `hooks/`, `components/`, `index.ts`.
2. Écrire d'abord les services et leurs tests.
3. Écrire la migration SQL, la RLS et les tests pgTAP.
4. Implémenter le repository, puis les hooks, puis l'UI.
5. Documenter.

## Tests

| Type                           | Outil                            | Emplacement                         |
| ------------------------------ | -------------------------------- | ----------------------------------- |
| Services, schémas, utilitaires | Jest                             | `*.test.ts` à côté du fichier testé |
| Composants                     | Jest + Testing Library           | `*.test.tsx` à côté du composant    |
| Repositories                   | Jest avec client Supabase simulé | `repositories/*.test.ts`            |
| RLS et fonctions SQL           | pgTAP                            | `supabase/tests/*.test.sql`         |
| Edge Functions                 | Deno test                        | `supabase/functions/<fn>/*.test.ts` |
