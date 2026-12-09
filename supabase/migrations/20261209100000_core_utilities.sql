-- =============================================================================
-- Utilitaires partagés par toutes les migrations.
-- =============================================================================

create extension if not exists citext with schema extensions;

-- Par sécurité, aucune nouvelle fonction n'est exécutable par défaut par les
-- rôles publics : chaque fonction exposée reçoit un GRANT explicite.
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon;

-- -----------------------------------------------------------------------------
-- Maintient automatiquement la colonne updated_at.
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Deux utilisateurs sont-ils « en relation » ?
-- (amis, membres d'un même groupe, participants d'une même conversation…)
--
-- Utilisé par la RLS des profils privés. En phase 1 il n'existe aucune relation :
-- la fonction renvoie toujours false. Elle est redéfinie (create or replace) par
-- les migrations des phases suivantes au fur et à mesure que les tables de
-- relations apparaissent. Elle ne donne JAMAIS accès à la localisation.
-- -----------------------------------------------------------------------------
create or replace function public.are_connected(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select false;
$$;

grant execute on function public.are_connected(uuid, uuid) to authenticated;
