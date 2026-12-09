-- =============================================================================
-- Phase 3 : lieu de résidence et autorisations de partage.
--
-- Règles de confidentialité (testées dans supabase/tests/004_locations.test.sql) :
--  1. `locations` n'est lisible QUE par son propriétaire.
--  2. Les autres utilisateurs passent par get_visible_locations(), qui applique
--     les autorisations explicites (location_grants) : aucune autorisation,
--     aucune donnée — même entre amis ou membres d'un même groupe.
--  3. Avec une autorisation « city », les colonnes précises ne quittent JAMAIS
--     la base. Les coordonnées « ville » sont le centre de la ville fourni par
--     le géocodeur, jamais dérivées de l'adresse précise.
-- =============================================================================

create type public.location_precision as enum ('city', 'precise');

create table public.locations (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  city text not null constraint locations_city_length check (char_length(btrim(city)) between 1 and 120),
  region text constraint locations_region_length check (char_length(region) <= 120),
  country text not null constraint locations_country_length check (char_length(btrim(country)) between 1 and 120),
  country_code text constraint locations_country_code check (country_code ~ '^[A-Z]{2}$'),
  city_lat double precision not null constraint locations_city_lat check (city_lat between -90 and 90),
  city_lng double precision not null constraint locations_city_lng check (city_lng between -180 and 180),
  address_line text constraint locations_address_length check (char_length(address_line) <= 200),
  precise_lat double precision constraint locations_precise_lat check (precise_lat between -90 and 90),
  precise_lng double precision constraint locations_precise_lng check (precise_lng between -180 and 180),
  updated_at timestamptz not null default now(),
  constraint locations_precise_complete check (
    (precise_lat is null and precise_lng is null and address_line is null)
    or (precise_lat is not null and precise_lng is not null)
  )
);

comment on table public.locations is
  'Lieu de résidence. Lisible uniquement par son propriétaire ; partage via get_visible_locations().';

create trigger locations_set_updated_at
  before update on public.locations
  for each row execute function public.set_updated_at();

create table public.location_grants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  grantee_user_id uuid references public.profiles (id) on delete cascade,
  grantee_group_id uuid references public.groups (id) on delete cascade,
  precision_level public.location_precision not null default 'city',
  created_at timestamptz not null default now(),
  constraint location_grants_one_target check (num_nonnulls(grantee_user_id, grantee_group_id) = 1),
  constraint location_grants_not_self check (grantee_user_id is distinct from owner_id)
);

create unique index location_grants_user_idx
  on public.location_grants (owner_id, grantee_user_id) where grantee_user_id is not null;
create unique index location_grants_group_idx
  on public.location_grants (owner_id, grantee_group_id) where grantee_group_id is not null;
create index location_grants_grantee_user_idx on public.location_grants (grantee_user_id);
create index location_grants_grantee_group_idx on public.location_grants (grantee_group_id);

-- -----------------------------------------------------------------------------
-- RLS : chacun ne gère que ses propres données et autorisations.
-- -----------------------------------------------------------------------------
alter table public.locations enable row level security;
alter table public.location_grants enable row level security;

revoke all on public.locations, public.location_grants from anon, authenticated;
grant select, insert, update, delete on public.locations to authenticated;
grant select, insert, update, delete on public.location_grants to authenticated;

create policy "locations: propriétaire uniquement"
  on public.locations for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "location_grants: lecture de ses autorisations"
  on public.location_grants for select to authenticated
  using (owner_id = (select auth.uid()));

-- On ne peut autoriser qu'un groupe dont on est membre.
create policy "location_grants: création"
  on public.location_grants for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (grantee_group_id is null or public.is_group_member(grantee_group_id))
  );

create policy "location_grants: modification de la précision"
  on public.location_grants for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and (grantee_group_id is null or public.is_group_member(grantee_group_id))
  );

create policy "location_grants: révocation"
  on public.location_grants for delete to authenticated
  using (owner_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Niveau d'accès d'un observateur à la localisation d'un propriétaire :
-- maximum entre l'autorisation directe et celles des groupes dont les DEUX
-- personnes sont membres (quitter le groupe coupe immédiatement l'accès).
-- -----------------------------------------------------------------------------
create or replace function public.location_access_level(p_owner uuid, p_viewer uuid default auth.uid())
returns text
language sql stable security definer set search_path = ''
as $$
  select case
    when p_owner = p_viewer then 'precise'
    else coalesce((
      select max(lg.precision_level)::text
      from public.location_grants lg
      where lg.owner_id = p_owner
        and (
          lg.grantee_user_id = p_viewer
          or exists (
            select 1
            from public.group_members viewer_m
            join public.group_members owner_m on owner_m.group_id = viewer_m.group_id
            where viewer_m.group_id = lg.grantee_group_id
              and viewer_m.user_id = p_viewer
              and owner_m.user_id = p_owner
          )
        )
    ), 'none')
  end;
$$;

grant execute on function public.location_access_level(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Localisations visibles par l'utilisateur connecté (lui compris).
-- p_group_id : limite aux membres d'un groupe dont l'utilisateur fait partie.
-- shared_group_ids : groupes communs (filtre et couleurs sur la carte).
-- -----------------------------------------------------------------------------
create or replace function public.get_visible_locations(p_group_id uuid default null)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_path text,
  is_me boolean,
  precision_level public.location_precision,
  city text,
  region text,
  country text,
  country_code text,
  lat double precision,
  lng double precision,
  address_line text,
  updated_at timestamptz,
  shared_group_ids uuid[]
)
language sql stable security definer set search_path = ''
as $$
  with me as (select auth.uid() as id),
  visible as (
    select l.*, public.location_access_level(l.user_id, (select id from me)) as level
    from public.locations l
    where (select id from me) is not null
  )
  select
    v.user_id,
    p.username::text,
    p.display_name,
    p.avatar_path,
    v.user_id = (select id from me),
    case when v.level = 'precise' and v.precise_lat is not null
      then 'precise'::public.location_precision else 'city'::public.location_precision end,
    v.city,
    v.region,
    v.country,
    v.country_code,
    case when v.level = 'precise' and v.precise_lat is not null then v.precise_lat else v.city_lat end,
    case when v.level = 'precise' and v.precise_lng is not null then v.precise_lng else v.city_lng end,
    case when v.level = 'precise' then v.address_line else null end,
    v.updated_at,
    coalesce((
      select array_agg(a.group_id order by a.group_id)
      from public.group_members a
      join public.group_members b on b.group_id = a.group_id
      where a.user_id = (select id from me) and b.user_id = v.user_id
    ), '{}')
  from visible v
  join public.profiles p on p.id = v.user_id
  where v.level <> 'none'
    and (
      p_group_id is null
      or (
        public.is_group_member(p_group_id)
        and exists (select 1 from public.group_members gm where gm.group_id = p_group_id and gm.user_id = v.user_id)
      )
    );
$$;

grant execute on function public.get_visible_locations(uuid) to authenticated;

-- Autorisations accordées, avec le nom de la personne ou du groupe.
create or replace function public.list_my_location_grants()
returns table (
  id uuid, precision_level public.location_precision,
  grantee_user_id uuid, grantee_group_id uuid,
  label text, avatar_path text, color text, created_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select lg.id, lg.precision_level, lg.grantee_user_id, lg.grantee_group_id,
    coalesce(p.display_name, g.name), coalesce(p.avatar_path, g.avatar_path), g.color, lg.created_at
  from public.location_grants lg
  left join public.profiles p on p.id = lg.grantee_user_id
  left join public.groups g on g.id = lg.grantee_group_id
  where lg.owner_id = auth.uid()
  order by lg.created_at;
$$;

grant execute on function public.list_my_location_grants() to authenticated;

-- -----------------------------------------------------------------------------
-- Cache du géocodage (Edge Function « geocode ») et limitation de débit.
-- Accès réservé au service (aucune politique pour les utilisateurs).
-- -----------------------------------------------------------------------------
create table public.geocode_cache (
  cache_key text primary key,
  provider text not null,
  results jsonb not null,
  created_at timestamptz not null default now()
);

create table public.geocode_rate_limits (
  user_id uuid primary key references auth.users (id) on delete cascade,
  window_start timestamptz not null default now(),
  request_count integer not null default 0
);

alter table public.geocode_cache enable row level security;
alter table public.geocode_rate_limits enable row level security;
revoke all on public.geocode_cache, public.geocode_rate_limits from anon, authenticated;

-- Fenêtre glissante d'une minute ; renvoie false au-delà de la limite.
create or replace function public.geocode_rate_hit(p_user_id uuid, p_limit integer default 30)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  current_count integer;
begin
  insert into public.geocode_rate_limits as r (user_id, window_start, request_count)
  values (p_user_id, now(), 1)
  on conflict (user_id) do update set
    request_count = case when r.window_start < now() - interval '1 minute' then 1 else r.request_count + 1 end,
    window_start = case when r.window_start < now() - interval '1 minute' then now() else r.window_start end
  returning request_count into current_count;
  return current_count <= p_limit;
end;
$$;

revoke execute on function public.geocode_rate_hit(uuid, integer) from public, anon, authenticated;
grant execute on function public.geocode_rate_hit(uuid, integer) to service_role;

-- -----------------------------------------------------------------------------
-- Défense en profondeur : les visiteurs non connectés (anon) ne peuvent
-- exécuter aucune fonction, sauf la vérification de pseudo à l'inscription.
-- Les privilèges par défaut de Supabase accordent EXECUTE à anon : on les retire
-- pour les fonctions existantes et futures.
-- -----------------------------------------------------------------------------
revoke execute on all functions in schema public from anon, public;
alter default privileges for role postgres in schema public revoke execute on functions from anon, public;
grant execute on function public.is_username_available(text) to anon;
