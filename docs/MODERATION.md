# Modération

Exigence des stores (App Store, règle 1.2 ; Google Play, contenus générés par les utilisateurs) : pouvoir **signaler**, **bloquer** et **agir sous 24 h**.

## Ce que fait l'application

| Action               | Effet                                                                                                                                                                                                                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bloquer              | Immédiat, dans les deux sens : plus d'amitié, d'invitations, de partage de position, de visibilité de la localisation ou du profil ; messages de la personne bloquée masqués pour celui qui bloque ; aucune notification. Réversible (Profil → Données et confidentialité → Utilisateurs bloqués) |
| Signaler             | Crée une ligne dans `public.user_reports` (motif, précisions, message éventuel). Proposé avec « bloquer aussi » coché par défaut                                                                                                                                                                  |
| Masquage automatique | Un message signalé par **3 personnes différentes** est masqué pour tous (`messages.hidden_at`) en attendant l'examen                                                                                                                                                                              |

## Traiter les signalements (tableau de bord Supabase → SQL Editor)

```sql
-- Signalements ouverts, du plus ancien au plus récent
select r.created_at, r.reason, r.details,
       reported.username as signale, reporter.username as par,
       m.body as message, m.id as message_id, r.id as report_id
from public.user_reports r
join public.profiles reported on reported.id = r.reported_user_id
left join public.profiles reporter on reporter.id = r.reporter_id
left join public.messages m on m.id = r.message_id
where r.status = 'open'
order by r.created_at;
```

Actions possibles :

```sql
-- Masquer définitivement un message
update public.messages set hidden_at = now() where id = '<message_id>';
-- Rétablir un message masqué à tort
update public.messages set hidden_at = null where id = '<message_id>';
-- Clore le signalement
update public.user_reports set status = 'resolved', resolved_at = now() where id = '<report_id>';
-- ou le rejeter
update public.user_reports set status = 'dismissed', resolved_at = now() where id = '<report_id>';
```

Suspendre ou supprimer un compte : **Authentication → Users** → utilisateur → _Ban user_ (suspension) ou _Delete user_ (suppression en cascade de toutes ses données).

## Organisation recommandée

- Consulter les signalements ouverts **au moins une fois par jour** (engagement de 24 h annoncé dans les conditions d'utilisation).
- Évolution possible : alerte e-mail à chaque nouveau signalement (trigger `pg_net` → Edge Function → SMTP), dès qu'un SMTP est configuré.
