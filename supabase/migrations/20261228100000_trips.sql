-- =============================================================================
-- Trajet partagé « Je rentre » (inspiré de Life360).
--
--  - Un trajet = un partage de position en direct (location_shares) + une
--    destination + une heure d'arrivée prévue. Un seul trajet actif à la fois.
--  - Arrivée détectée automatiquement à 150 m de la destination (ou déclarée) :
--    les destinataires sont prévenus et le partage s'arrête.
--  - Retard : 10 minutes après l'heure prévue, une alerte aux destinataires
--    (une seule, réarmée si la personne prolonge son trajet).
--  - Les notifications génériques du partage (« Position partagée »,
--    « Partage terminé ») sont remplacées par celles du trajet.
--  - Les heures affichées dans les notifications sont à l'heure de Paris.
-- =============================================================================

alter type public.notification_type add value if not exists 'trip';

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  share_id uuid not null unique references public.location_shares (id) on delete cascade,
  destination_label text not null constraint trips_destination_length check (char_length(btrim(destination_label)) between 1 and 100),
  dest_lat double precision not null constraint trips_dest_lat check (dest_lat between -90 and 90),
  dest_lng double precision not null constraint trips_dest_lng check (dest_lng between -180 and 180),
  started_at timestamptz not null default now(),
  expected_arrival_at timestamptz not null,
  arrived_at timestamptz,
  cancelled_at timestamptz,
  late_notified_at timestamptz
);

create unique index trips_one_active_per_owner on public.trips (owner_id)
  where arrived_at is null and cancelled_at is null;

alter table public.trips enable row level security;
revoke all on public.trips from anon, authenticated;
grant select on public.trips to authenticated;

-- Fonction d'aide (security definer) : évite la récursion entre les politiques
-- de location_shares et location_share_recipients.
create or replace function public.is_share_recipient(p_share_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.location_share_recipients r
    where r.share_id = p_share_id and r.recipient_id = (select auth.uid())
  );
$$;

grant execute on function public.is_share_recipient(uuid) to authenticated;

create policy "trips: auteur et destinataires"
  on public.trips for select to authenticated
  using (owner_id = (select auth.uid()) or public.is_share_recipient(share_id));

-- Distance à vol d'oiseau en mètres (haversine).
create or replace function private.distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision
language sql immutable set search_path = ''
as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ));
$$;

create or replace function private.paris_time(p_at timestamptz)
returns text
language sql stable set search_path = ''
as $$
  select to_char(p_at at time zone 'Europe/Paris', 'HH24:MI');
$$;

-- Notifie tous les destinataires du partage d'un trajet.
create or replace function private.notify_trip(p_trip public.trips, p_title text, p_body text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  recipient uuid;
begin
  for recipient in
    select r.recipient_id from public.location_share_recipients r where r.share_id = p_trip.share_id
  loop
    perform private.notify(recipient, 'trip', p_title, p_body,
      jsonb_build_object('route', 'trip', 'tripId', p_trip.id, 'userId', p_trip.owner_id));
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- Notifications génériques du partage : remplacées par celles du trajet.
-- -----------------------------------------------------------------------------
create or replace function private.on_share_recipient()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  person text;
begin
  if current_setting('amigo.trip_share', true) = 'on' then
    return null;
  end if;
  select p.display_name into person
  from public.location_shares s join public.profiles p on p.id = s.owner_id
  where s.id = new.share_id;
  perform private.notify(new.recipient_id, 'location_share_started', 'Position partagée',
    person || ' partage sa position en direct avec vous', jsonb_build_object('route', 'map'));
  return null;
end;
$$;

create or replace function private.notify_share_end(p_share_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  person text;
  recipient uuid;
begin
  update public.location_shares set end_notified_at = now()
  where id = p_share_id and end_notified_at is null;
  if not found then return; end if;
  if exists (select 1 from public.trips where share_id = p_share_id) then
    return;
  end if;
  select p.display_name into person
  from public.location_shares s join public.profiles p on p.id = s.owner_id where s.id = p_share_id;
  for recipient in select recipient_id from public.location_share_recipients where share_id = p_share_id loop
    perform private.notify(recipient, 'location_share_ended', 'Partage terminé',
      person || ' ne partage plus sa position', jsonb_build_object('route', 'map'));
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- Démarrer un trajet. Renvoie son id.
-- -----------------------------------------------------------------------------
create or replace function public.start_trip(
  p_destination_label text,
  p_dest_lat double precision,
  p_dest_lng double precision,
  p_expected_minutes integer,
  p_recipient_ids uuid[] default '{}',
  p_group_id uuid default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  label text := btrim(p_destination_label);
  new_share uuid;
  trip public.trips;
  person text;
begin
  if label is null or char_length(label) not between 1 and 100 then
    raise exception 'invalid destination' using errcode = '22023';
  end if;
  if p_expected_minutes is null or p_expected_minutes not between 5 and 720 then
    raise exception 'invalid duration' using errcode = '22023';
  end if;
  if exists (select 1 from public.trips where owner_id = me and arrived_at is null and cancelled_at is null) then
    raise exception 'a trip is already in progress' using errcode = '23505';
  end if;

  perform set_config('amigo.trip_share', 'on', true);
  new_share := public.start_location_share(p_recipient_ids, p_group_id, null);
  perform set_config('amigo.trip_share', 'off', true);

  insert into public.trips (owner_id, share_id, destination_label, dest_lat, dest_lng, expected_arrival_at)
  values (me, new_share, label, p_dest_lat, p_dest_lng, now() + make_interval(mins => p_expected_minutes))
  returning * into trip;

  select display_name into person from public.profiles where id = me;
  perform private.notify_trip(trip, person || ' est en route',
    'Destination : ' || label || '. Arrivée prévue vers ' || private.paris_time(trip.expected_arrival_at)
      || '. Vous pouvez suivre son trajet.');
  return trip.id;
end;
$$;

-- Prolonger l'heure d'arrivée prévue (retard réarmé).
create or replace function public.extend_trip(p_trip_id uuid, p_minutes integer)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  trip public.trips;
  person text;
begin
  if p_minutes is null or p_minutes not between 5 and 240 then
    raise exception 'invalid duration' using errcode = '22023';
  end if;
  update public.trips
  set expected_arrival_at = greatest(expected_arrival_at, now()) + make_interval(mins => p_minutes),
      late_notified_at = null
  where id = p_trip_id and owner_id = auth.uid() and arrived_at is null and cancelled_at is null
  returning * into trip;
  if trip.id is null then
    raise exception 'trip not found' using errcode = 'P0002';
  end if;
  select display_name into person from public.profiles where id = trip.owner_id;
  perform private.notify_trip(trip, person || ' a du retard',
    'Nouvelle arrivée prévue vers ' || private.paris_time(trip.expected_arrival_at) || '.');
end;
$$;

-- Fin d'un trajet : arrivée (p_arrived) ou annulation. Arrête le partage.
create or replace function private.end_trip(p_trip public.trips, p_arrived boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  person text;
begin
  update public.trips
  set arrived_at = case when p_arrived then now() end,
      cancelled_at = case when p_arrived then null else now() end
  where id = p_trip.id and arrived_at is null and cancelled_at is null;
  if not found then return; end if;

  update public.location_shares set stopped_at = now() where id = p_trip.share_id and stopped_at is null;

  select display_name into person from public.profiles where id = p_trip.owner_id;
  if p_arrived then
    perform private.notify_trip(p_trip, person || ' est bien arrivé·e',
      'Arrivée à ' || p_trip.destination_label || ' à ' || private.paris_time(now()) || '.');
  else
    perform private.notify_trip(p_trip, person || ' a arrêté son trajet',
      'Le suivi vers ' || p_trip.destination_label || ' est terminé.');
  end if;
end;
$$;

create or replace function public.finish_trip(p_trip_id uuid, p_arrived boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  trip public.trips;
begin
  select * into trip from public.trips
  where id = p_trip_id and owner_id = auth.uid() and arrived_at is null and cancelled_at is null;
  if trip.id is null then
    raise exception 'trip not found' using errcode = 'P0002';
  end if;
  perform private.end_trip(trip, coalesce(p_arrived, false));
  -- Plus aucun partage actif : dernière position effacée.
  if not exists (
    select 1 from public.location_shares s
    where s.owner_id = auth.uid() and s.stopped_at is null and (s.expires_at is null or s.expires_at > now())
  ) then
    delete from public.live_positions where user_id = auth.uid();
  end if;
end;
$$;

-- Arrivée automatique : position reçue à moins de 150 m de la destination.
create or replace function private.on_live_position_trip()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  trip public.trips;
begin
  select * into trip from public.trips
  where owner_id = new.user_id and arrived_at is null and cancelled_at is null;
  if trip.id is not null
     and private.distance_m(new.lat, new.lng, trip.dest_lat, trip.dest_lng) <= 150 then
    perform private.end_trip(trip, true);
  end if;
  return null;
end;
$$;

create trigger live_positions_trip_arrival
  after insert or update of lat, lng on public.live_positions
  for each row execute function private.on_live_position_trip();

-- Partage du trajet arrêté depuis l'écran de partage : trajet annulé.
create or replace function private.on_trip_share_stopped()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  trip public.trips;
begin
  if old.stopped_at is null and new.stopped_at is not null then
    select * into trip from public.trips
    where share_id = new.id and arrived_at is null and cancelled_at is null;
    if trip.id is not null then
      perform private.end_trip(trip, false);
    end if;
  end if;
  return null;
end;
$$;

create trigger location_shares_end_trip
  after update of stopped_at on public.location_shares
  for each row execute function private.on_trip_share_stopped();

-- -----------------------------------------------------------------------------
-- Trajets en cours visibles : les siens et ceux qu'on suit.
-- -----------------------------------------------------------------------------
create or replace function public.list_trips()
returns table (
  id uuid, owner_id uuid, display_name text, avatar_path text, is_mine boolean,
  destination_label text, dest_lat double precision, dest_lng double precision,
  started_at timestamptz, expected_arrival_at timestamptz,
  remaining_m double precision, position_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select t.id, t.owner_id, p.display_name, p.avatar_path, t.owner_id = auth.uid(),
    t.destination_label, t.dest_lat, t.dest_lng, t.started_at, t.expected_arrival_at,
    case when lp.user_id is not null then private.distance_m(lp.lat, lp.lng, t.dest_lat, t.dest_lng) end,
    lp.updated_at
  from public.trips t
  join public.profiles p on p.id = t.owner_id
  join public.location_shares s on s.id = t.share_id
  left join public.live_positions lp on lp.user_id = t.owner_id
  where t.arrived_at is null and t.cancelled_at is null and s.stopped_at is null
    and (
      t.owner_id = auth.uid()
      or exists (
        select 1 from public.location_share_recipients r
        where r.share_id = t.share_id and r.recipient_id = auth.uid()
      )
    )
    and not public.is_blocked_between(auth.uid(), t.owner_id)
  order by t.owner_id = auth.uid() desc, t.expected_arrival_at;
$$;

-- -----------------------------------------------------------------------------
-- Retards et trajets oubliés (pg_cron, toutes les 5 minutes).
-- -----------------------------------------------------------------------------
create or replace function public.check_trips()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  trip public.trips;
  person text;
  remaining double precision;
begin
  -- Trajet oublié depuis plus de 24 h : arrêt silencieux du partage.
  for trip in
    select * from public.trips
    where arrived_at is null and cancelled_at is null and started_at < now() - interval '24 hours'
  loop
    perform private.end_trip(trip, false);
  end loop;

  for trip in
    select * from public.trips
    where arrived_at is null and cancelled_at is null and late_notified_at is null
      and expected_arrival_at < now() - interval '10 minutes'
    for update skip locked
  loop
    update public.trips set late_notified_at = now() where id = trip.id;
    select display_name into person from public.profiles where id = trip.owner_id;
    select private.distance_m(lp.lat, lp.lng, trip.dest_lat, trip.dest_lng) into remaining
    from public.live_positions lp where lp.user_id = trip.owner_id;
    perform private.notify_trip(trip, person || ' n''est pas encore arrivé·e',
      'Arrivée prévue à ' || private.paris_time(trip.expected_arrival_at) || ' à ' || trip.destination_label
        || coalesce('. Encore ' || case when remaining >= 1000 then round((remaining / 1000)::numeric, 1) || ' km'
                                       else round(remaining::numeric) || ' m' end || ' à vol d''oiseau', '')
        || '. Prenez de ses nouvelles.');
    perform private.notify(trip.owner_id, 'trip', 'Tout va bien ?',
      'Vous deviez arriver à ' || trip.destination_label || ' vers ' || private.paris_time(trip.expected_arrival_at)
        || '. Prolongez votre trajet ou indiquez que vous êtes arrivé·e.',
      jsonb_build_object('route', 'trip', 'tripId', trip.id));
  end loop;
end;
$$;

revoke execute on function public.check_trips() from public, anon, authenticated;
revoke execute on function private.end_trip(public.trips, boolean) from public, anon, authenticated;
revoke execute on function private.notify_trip(public.trips, text, text) from public, anon, authenticated;
select cron.schedule('check-trips', '*/5 * * * *', 'select public.check_trips()');

grant execute on function public.start_trip(text, double precision, double precision, integer, uuid[], uuid) to authenticated;
grant execute on function public.extend_trip(uuid, integer) to authenticated;
grant execute on function public.finish_trip(uuid, boolean) to authenticated;
grant execute on function public.list_trips() to authenticated;
grant execute on function public.is_share_recipient(uuid) to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
