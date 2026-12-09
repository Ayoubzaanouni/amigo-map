-- =============================================================================
-- Phase 4 : partage temporaire de la position en temps réel.
--
--  - Un partage (location_shares) a des destinataires explicites, figés à sa
--    création (partager « avec un groupe » = ses membres à cet instant).
--  - live_positions ne contient QUE la dernière position (aucun historique).
--  - L'expiration est vérifiée à chaque lecture (expires_at > now()) : elle est
--    immédiate, sans dépendre d'une tâche planifiée. pg_cron ne fait que du
--    ménage (positions orphelines, vieux partages, cache de géocodage).
-- =============================================================================

create table public.location_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  source_group_id uuid references public.groups (id) on delete set null,
  started_at timestamptz not null default now(),
  -- NULL = jusqu'à l'arrêt manuel.
  expires_at timestamptz,
  stopped_at timestamptz,
  constraint location_shares_expiry check (expires_at is null or expires_at > started_at)
);

create index location_shares_owner_active_idx on public.location_shares (owner_id) where stopped_at is null;

create table public.location_share_recipients (
  share_id uuid not null references public.location_shares (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  primary key (share_id, recipient_id)
);

create index location_share_recipients_recipient_idx on public.location_share_recipients (recipient_id);

create table public.live_positions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  lat double precision not null constraint live_positions_lat check (lat between -90 and 90),
  lng double precision not null constraint live_positions_lng check (lng between -180 and 180),
  accuracy_m real constraint live_positions_accuracy check (accuracy_m is null or accuracy_m >= 0),
  heading real,
  speed real,
  recorded_at timestamptz not null,
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Aides.
-- -----------------------------------------------------------------------------
-- Le propriétaire a-t-il un partage actif dont p_viewer est destinataire ?
create or replace function public.can_see_live_position(p_owner uuid, p_viewer uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_owner = p_viewer or exists (
    select 1
    from public.location_shares s
    join public.location_share_recipients r on r.share_id = s.id
    where s.owner_id = p_owner and r.recipient_id = p_viewer
      and s.stopped_at is null and (s.expires_at is null or s.expires_at > now())
  );
$$;

grant execute on function public.can_see_live_position(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- RLS : lecture seule pour les utilisateurs ; écriture via fonctions.
-- -----------------------------------------------------------------------------
alter table public.location_shares enable row level security;
alter table public.location_share_recipients enable row level security;
alter table public.live_positions enable row level security;

revoke all on public.location_shares, public.location_share_recipients, public.live_positions
  from anon, authenticated;
grant select on public.location_shares, public.location_share_recipients, public.live_positions
  to authenticated;

create policy "location_shares: propriétaire et destinataires"
  on public.location_shares for select to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.location_share_recipients r
      where r.share_id = location_shares.id and r.recipient_id = (select auth.uid())
    )
  );

create policy "location_share_recipients: propriétaire du partage ou destinataire"
  on public.location_share_recipients for select to authenticated
  using (
    recipient_id = (select auth.uid())
    or exists (select 1 from public.location_shares s where s.id = share_id and s.owner_id = (select auth.uid()))
  );

-- Cette politique est aussi appliquée par Supabase Realtime : un abonné ne
-- reçoit que les positions qu'il a le droit de lire, et plus rien après expiration.
create policy "live_positions: soi-même ou destinataire d'un partage actif"
  on public.live_positions for select to authenticated
  using (public.can_see_live_position(user_id));

alter publication supabase_realtime add table public.live_positions;

-- -----------------------------------------------------------------------------
-- Démarrer un partage. Destinataires : personnes choisies (amis ou co-membres)
-- et/ou tous les membres actuels d'un groupe dont on fait partie.
-- Durées autorisées : 15, 30, 60, 180, 360, 720, 1440 minutes, ou NULL.
-- -----------------------------------------------------------------------------
create or replace function public.start_location_share(
  p_recipient_ids uuid[] default '{}',
  p_group_id uuid default null,
  p_duration_minutes integer default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_share_id uuid;
  recipient_count integer;
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_duration_minutes is not null and p_duration_minutes not in (15, 30, 60, 180, 360, 720, 1440) then
    raise exception 'invalid duration' using errcode = '22023';
  end if;
  if p_group_id is not null and not public.is_group_member(p_group_id) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_recipient_ids, '{}')) rid
    where rid = me or not public.are_connected(me, rid)
  ) then
    raise exception 'recipients must be friends or group members' using errcode = '42501';
  end if;

  insert into public.location_shares (owner_id, source_group_id, expires_at)
  values (
    me, p_group_id,
    case when p_duration_minutes is null then null else now() + make_interval(mins => p_duration_minutes) end
  )
  returning id into v_share_id;

  insert into public.location_share_recipients (share_id, recipient_id)
  select distinct v_share_id, rid
  from (
    select unnest(coalesce(p_recipient_ids, '{}')) as rid
    union
    select gm.user_id from public.group_members gm where p_group_id is not null and gm.group_id = p_group_id
  ) all_recipients
  where rid <> me;

  get diagnostics recipient_count = row_count;
  if recipient_count = 0 then
    raise exception 'no recipient' using errcode = '22023';
  end if;
  return v_share_id;
end;
$$;

create or replace function public.stop_location_share(p_share_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.location_shares set stopped_at = now()
  where id = p_share_id and owner_id = auth.uid() and stopped_at is null;
  if not found then
    raise exception 'share not found' using errcode = 'P0002';
  end if;
  -- Plus aucun partage actif : la dernière position est effacée immédiatement.
  if not exists (
    select 1 from public.location_shares s
    where s.owner_id = auth.uid() and s.stopped_at is null and (s.expires_at is null or s.expires_at > now())
  ) then
    delete from public.live_positions where user_id = auth.uid();
  end if;
end;
$$;

-- Envoi d'une position. Refusé (false) sans partage actif : l'app arrête alors
-- le suivi. Les positions trop anciennes ou datées du futur sont rejetées.
create or replace function public.update_live_position(
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m real default null,
  p_heading real default null,
  p_speed real default null,
  p_recorded_at timestamptz default now()
)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if not exists (
    select 1 from public.location_shares s
    where s.owner_id = me and s.stopped_at is null and (s.expires_at is null or s.expires_at > now())
  ) then
    delete from public.live_positions where user_id = me;
    return false;
  end if;
  if p_recorded_at > now() + interval '1 minute' or p_recorded_at < now() - interval '1 hour' then
    raise exception 'invalid timestamp' using errcode = '22023';
  end if;
  insert into public.live_positions as lp (user_id, lat, lng, accuracy_m, heading, speed, recorded_at, updated_at)
  values (me, p_lat, p_lng, p_accuracy_m, p_heading, p_speed, p_recorded_at, now())
  on conflict (user_id) do update set
    lat = excluded.lat, lng = excluded.lng, accuracy_m = excluded.accuracy_m,
    heading = excluded.heading, speed = excluded.speed,
    recorded_at = excluded.recorded_at, updated_at = now()
  -- Ignore une position plus ancienne que celle déjà connue (envois désordonnés).
  where excluded.recorded_at >= lp.recorded_at;
  return true;
end;
$$;

-- Mes partages actifs, avec leurs destinataires.
create or replace function public.list_my_active_shares()
returns table (
  id uuid, started_at timestamptz, expires_at timestamptz, source_group_id uuid,
  group_name text, recipient_count integer, recipient_names text[]
)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.started_at, s.expires_at, s.source_group_id, g.name,
    (select count(*)::int from public.location_share_recipients r where r.share_id = s.id),
    (select array_agg(p.display_name order by p.display_name)
       from public.location_share_recipients r join public.profiles p on p.id = r.recipient_id
       where r.share_id = s.id)
  from public.location_shares s
  left join public.groups g on g.id = s.source_group_id
  where s.owner_id = auth.uid() and s.stopped_at is null and (s.expires_at is null or s.expires_at > now())
  order by s.started_at desc;
$$;

-- Positions en direct visibles par l'utilisateur (hors la sienne).
create or replace function public.get_visible_live_positions()
returns table (
  user_id uuid, username text, display_name text, avatar_path text,
  lat double precision, lng double precision, accuracy_m real,
  recorded_at timestamptz, expires_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select lp.user_id, p.username::text, p.display_name, p.avatar_path,
    lp.lat, lp.lng, lp.accuracy_m, lp.recorded_at,
    (select case when bool_or(s.expires_at is null) then null else max(s.expires_at) end
       from public.location_shares s
       join public.location_share_recipients r on r.share_id = s.id
       where s.owner_id = lp.user_id and r.recipient_id = auth.uid()
         and s.stopped_at is null and (s.expires_at is null or s.expires_at > now()))
  from public.live_positions lp
  join public.profiles p on p.id = lp.user_id
  where lp.user_id <> auth.uid() and public.can_see_live_position(lp.user_id);
$$;

grant execute on function public.start_location_share(uuid[], uuid, integer) to authenticated;
grant execute on function public.stop_location_share(uuid) to authenticated;
grant execute on function public.update_live_position(double precision, double precision, real, real, real, timestamptz) to authenticated;
grant execute on function public.list_my_active_shares() to authenticated;
grant execute on function public.get_visible_live_positions() to authenticated;

-- -----------------------------------------------------------------------------
-- Ménage planifié (pg_cron) : la sécurité ne dépend PAS de ce job.
-- -----------------------------------------------------------------------------
create or replace function public.purge_expired_location_data()
returns void
language sql security definer set search_path = ''
as $$
  -- Positions sans partage actif.
  delete from public.live_positions lp
  where not exists (
    select 1 from public.location_shares s
    where s.owner_id = lp.user_id and s.stopped_at is null and (s.expires_at is null or s.expires_at > now())
  );
  -- Partages terminés depuis plus de 30 jours.
  delete from public.location_shares
  where coalesce(stopped_at, expires_at) < now() - interval '30 days';
  -- Cache de géocodage de plus de 30 jours.
  delete from public.geocode_cache where created_at < now() - interval '30 days';
$$;

revoke execute on function public.purge_expired_location_data() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('purge-expired-location-data', '*/5 * * * *', 'select public.purge_expired_location_data()');
