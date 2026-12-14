-- =============================================================================
-- Historique des positions (désactivé par défaut).
--
--  - La personne l'active elle-même et choisit la durée de conservation
--    (1, 7 ou 30 jours). Le désactiver efface tout son historique.
--  - Les positions sont enregistrées pendant un partage en direct (trigger sur
--    live_positions) et, hors partage, par record_location_history.
--  - Les positions proches (moins de 100 m, moins de 30 min d'écart) sont
--    fusionnées : une ligne = un lieu, avec heure d'arrivée et de départ.
--  - Lecture : la personne voit tout son historique. Si elle l'autorise, les
--    destinataires d'un partage actif voient son parcours depuis le début de ce
--    partage, jamais pendant une bulle.
-- =============================================================================

create table public.location_history_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  retention_days smallint not null default 7
    constraint location_history_retention check (retention_days in (1, 7, 30)),
  share_trail boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.location_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  lat double precision not null constraint location_history_lat check (lat between -90 and 90),
  lng double precision not null constraint location_history_lng check (lng between -180 and 180),
  accuracy_m real constraint location_history_accuracy check (accuracy_m is null or accuracy_m >= 0),
  arrived_at timestamptz not null,
  left_at timestamptz not null,
  constraint location_history_period check (left_at >= arrived_at)
);

create index location_history_user_arrived_idx on public.location_history (user_id, arrived_at desc);

alter table public.location_history_settings enable row level security;
alter table public.location_history enable row level security;
revoke all on public.location_history_settings, public.location_history from anon, authenticated;
grant select on public.location_history_settings, public.location_history to authenticated;

create policy "location_history_settings: ses propres réglages"
  on public.location_history_settings for select to authenticated
  using (user_id = (select auth.uid()));

-- Les proches lisent le parcours via list_location_history, jamais la table.
create policy "location_history: son propre historique"
  on public.location_history for select to authenticated
  using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Enregistrement d'un point (fusion avec le précédent s'il est sur place).
-- -----------------------------------------------------------------------------
create or replace function private.record_history_point(
  p_user_id uuid,
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m real,
  p_at timestamptz
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  last public.location_history;
begin
  -- Position trop imprécise : elle dessinerait un faux détour.
  if p_accuracy_m is not null and p_accuracy_m > 200 then
    return;
  end if;

  select * into last from public.location_history
  where user_id = p_user_id order by arrived_at desc limit 1;

  if last.id is not null and p_at <= last.left_at then
    return;
  end if;

  if last.id is not null
     and private.distance_m(last.lat, last.lng, p_lat, p_lng) <= 100
     and p_at - last.left_at <= interval '30 minutes' then
    update public.location_history set left_at = p_at where id = last.id;
  else
    insert into public.location_history (user_id, lat, lng, accuracy_m, arrived_at, left_at)
    values (p_user_id, p_lat, p_lng, p_accuracy_m, p_at, p_at);
  end if;
end;
$$;

-- Pendant un partage en direct : chaque position reçue alimente l'historique.
create or replace function private.on_live_position_history()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.location_history_settings where user_id = new.user_id) then
    perform private.record_history_point(new.user_id, new.lat, new.lng, new.accuracy_m, new.recorded_at);
  end if;
  return null;
end;
$$;

create trigger live_positions_history
  after insert or update of lat, lng, recorded_at on public.live_positions
  for each row execute function private.on_live_position_history();

-- Hors partage : l'app envoie ses positions ici. false = historique désactivé
-- (l'app arrête alors le suivi).
create or replace function public.record_location_history(
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m real default null,
  p_recorded_at timestamptz default now()
)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if not exists (select 1 from public.location_history_settings where user_id = me) then
    return false;
  end if;
  if p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid coordinates' using errcode = '22023';
  end if;
  if p_recorded_at > now() + interval '1 minute' or p_recorded_at < now() - interval '1 hour' then
    raise exception 'invalid timestamp' using errcode = '22023';
  end if;
  perform private.record_history_point(me, p_lat, p_lng, p_accuracy_m, p_recorded_at);
  return true;
end;
$$;

-- -----------------------------------------------------------------------------
-- Réglages.
-- -----------------------------------------------------------------------------
create or replace function public.set_location_history(
  p_enabled boolean,
  p_retention_days integer default 7,
  p_share_trail boolean default false
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if not p_enabled then
    delete from public.location_history where user_id = me;
    delete from public.location_history_settings where user_id = me;
    return;
  end if;
  if p_retention_days not in (1, 7, 30) then
    raise exception 'invalid retention' using errcode = '22023';
  end if;

  insert into public.location_history_settings (user_id, retention_days, share_trail)
  values (me, p_retention_days, p_share_trail)
  on conflict (user_id) do update set
    retention_days = excluded.retention_days,
    share_trail = excluded.share_trail,
    updated_at = now();

  -- Durée raccourcie : les points trop anciens partent tout de suite.
  delete from public.location_history
  where user_id = me and left_at < now() - make_interval(days => p_retention_days);
end;
$$;

create or replace function public.clear_location_history()
returns void
language sql security definer set search_path = ''
as $$
  delete from public.location_history where user_id = auth.uid();
$$;

-- -----------------------------------------------------------------------------
-- Lecture.
-- -----------------------------------------------------------------------------

-- Le parcours de p_owner est-il visible par p_viewer (hors soi-même) ?
create or replace function private.can_see_trail(p_owner uuid, p_viewer uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_owner <> p_viewer
    and exists (select 1 from public.location_history_settings where user_id = p_owner and share_trail)
    and public.can_see_live_position(p_owner, p_viewer)
    and not public.has_active_bubble(p_owner);
$$;

create or replace function public.list_location_history(
  p_user_id uuid,
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  id bigint, lat double precision, lng double precision, accuracy_m real,
  arrived_at timestamptz, left_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  since timestamptz := '-infinity';
begin
  if p_user_id <> me then
    if not private.can_see_trail(p_user_id, me) then
      raise exception 'trail not shared' using errcode = '42501';
    end if;
    -- Seulement depuis le début du partage en cours.
    select min(s.started_at) into since
    from public.location_shares s
    join public.location_share_recipients r on r.share_id = s.id
    where s.owner_id = p_user_id and r.recipient_id = me
      and s.stopped_at is null and (s.expires_at is null or s.expires_at > now());
  end if;

  return query
    select h.id, h.lat, h.lng, h.accuracy_m, h.arrived_at, h.left_at
    from public.location_history h
    where h.user_id = p_user_id
      and h.left_at >= p_from and h.arrived_at <= p_to
      and h.arrived_at >= since
    order by h.arrived_at
    limit 5000;
end;
$$;

-- Positions en direct : indique si le parcours est consultable.
drop function public.get_visible_live_positions();

create or replace function public.get_visible_live_positions()
returns table (
  user_id uuid, username text, display_name text, avatar_path text,
  lat double precision, lng double precision, accuracy_m real,
  recorded_at timestamptz, expires_at timestamptz,
  battery_level smallint, battery_charging boolean,
  bubble_radius_m integer, bubble_expires_at timestamptz,
  trail_visible boolean
)
language sql stable security definer set search_path = ''
as $$
  select lp.user_id, p.username::text, p.display_name, p.avatar_path,
    coalesce(b.center_lat, lp.lat), coalesce(b.center_lng, lp.lng),
    case when b.user_id is null then lp.accuracy_m else b.radius_m::real end,
    lp.recorded_at,
    (select case when bool_or(s.expires_at is null) then null else max(s.expires_at) end
       from public.location_shares s
       join public.location_share_recipients r on r.share_id = s.id
       where s.owner_id = lp.user_id and r.recipient_id = auth.uid()
         and s.stopped_at is null and (s.expires_at is null or s.expires_at > now())),
    lp.battery_level, lp.battery_charging,
    b.radius_m, b.expires_at,
    b.user_id is null and exists (
      select 1 from public.location_history_settings hs where hs.user_id = lp.user_id and hs.share_trail
    )
  from public.live_positions lp
  join public.profiles p on p.id = lp.user_id
  left join public.location_bubbles b on b.user_id = lp.user_id and b.expires_at > now()
  where lp.user_id <> auth.uid() and public.can_see_live_position(lp.user_id);
$$;

-- -----------------------------------------------------------------------------
-- Rétention.
-- -----------------------------------------------------------------------------
create or replace function public.purge_location_history()
returns void
language sql security definer set search_path = ''
as $$
  delete from public.location_history h
  using public.location_history_settings s
  where s.user_id = h.user_id and h.left_at < now() - make_interval(days => s.retention_days::integer);
$$;

select cron.schedule('purge-location-history', '17 * * * *', 'select public.purge_location_history()');

revoke execute on function public.purge_location_history() from public, anon, authenticated;
grant execute on function public.record_location_history(double precision, double precision, real, timestamptz) to authenticated;
grant execute on function public.set_location_history(boolean, integer, boolean) to authenticated;
grant execute on function public.clear_location_history() to authenticated;
grant execute on function public.list_location_history(uuid, timestamptz, timestamptz) to authenticated;
grant execute on function public.get_visible_live_positions() to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
