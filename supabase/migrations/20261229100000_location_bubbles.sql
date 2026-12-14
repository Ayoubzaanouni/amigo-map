-- =============================================================================
-- Bulle : position approximative temporaire (inspiré des « Bubbles » de Life360).
--
--  - Pendant un partage en direct, la personne remplace sa position exacte par
--    une zone de 1, 3, 10 ou 25 km pendant 1, 3 ou 6 heures. Le centre est
--    décalé au hasard (jusqu'à la moitié du rayon) : il ne révèle pas la position.
--  - Les destinataires ne reçoivent plus aucune coordonnée exacte : ni par
--    get_visible_live_positions, ni par Realtime (politique de live_positions),
--    ni par la distance restante d'un trajet.
--  - La bulle éclate si la personne sort de la zone ou déclenche un SOS.
-- =============================================================================

create table public.location_bubbles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  center_lat double precision not null,
  center_lng double precision not null,
  radius_m integer not null constraint location_bubbles_radius check (radius_m in (1000, 3000, 10000, 25000)),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.location_bubbles enable row level security;
revoke all on public.location_bubbles from anon, authenticated;
grant select on public.location_bubbles to authenticated;

create policy "location_bubbles: sa propre bulle"
  on public.location_bubbles for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.has_active_bubble(p_user_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.location_bubbles b where b.user_id = p_user_id and b.expires_at > now()
  );
$$;

grant execute on function public.has_active_bubble(uuid) to authenticated;

-- Realtime applique aussi cette politique : plus aucune position exacte reçue
-- par les destinataires pendant une bulle (ils voient la zone via la fonction).
drop policy "live_positions: soi-même ou destinataire d'un partage actif" on public.live_positions;
create policy "live_positions: soi-même ou destinataire d'un partage actif hors bulle"
  on public.live_positions for select to authenticated
  using (
    public.can_see_live_position(user_id)
    and (user_id = (select auth.uid()) or not public.has_active_bubble(user_id))
  );

-- -----------------------------------------------------------------------------
-- Créer ou remplacer sa bulle autour de sa position actuelle.
-- -----------------------------------------------------------------------------
create or replace function public.start_bubble(
  p_lat double precision,
  p_lng double precision,
  p_radius_m integer,
  p_hours integer
)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare
  offset_m double precision;
  bearing double precision;
  expiry timestamptz;
begin
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid position' using errcode = '22023';
  end if;
  if p_radius_m is null or p_radius_m not in (1000, 3000, 10000, 25000) then
    raise exception 'invalid radius' using errcode = '22023';
  end if;
  if p_hours is null or p_hours not in (1, 3, 6) then
    raise exception 'invalid duration' using errcode = '22023';
  end if;

  offset_m := random() * p_radius_m * 0.5;
  bearing := random() * 2 * pi();
  expiry := now() + make_interval(hours => p_hours);

  insert into public.location_bubbles (user_id, center_lat, center_lng, radius_m, expires_at)
  values (
    auth.uid(),
    p_lat + (offset_m * cos(bearing)) / 111320,
    p_lng + (offset_m * sin(bearing)) / (111320 * greatest(cos(radians(p_lat)), 0.01)),
    p_radius_m,
    expiry
  )
  on conflict (user_id) do update set
    center_lat = excluded.center_lat, center_lng = excluded.center_lng,
    radius_m = excluded.radius_m, expires_at = excluded.expires_at, created_at = now();
  return expiry;
end;
$$;

create or replace function public.stop_bubble()
returns void
language sql security definer set search_path = ''
as $$
  delete from public.location_bubbles where user_id = auth.uid();
$$;

-- Sortie de la zone : la bulle éclate.
create or replace function private.on_live_position_bubble()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.location_bubbles b
  where b.user_id = new.user_id
    and private.distance_m(new.lat, new.lng, b.center_lat, b.center_lng) > b.radius_m;
  return null;
end;
$$;

create trigger live_positions_bubble_exit
  after insert or update of lat, lng on public.live_positions
  for each row execute function private.on_live_position_bubble();

-- SOS : la bulle éclate pour que les contacts voient la position exacte.
create or replace function private.on_sos_pop_bubble()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.location_bubbles where user_id = new.user_id;
  return null;
end;
$$;

create trigger sos_alerts_pop_bubble
  after insert on public.sos_alerts
  for each row execute function private.on_sos_pop_bubble();

-- -----------------------------------------------------------------------------
-- Positions en direct visibles : zone au lieu de la position pendant une bulle.
-- -----------------------------------------------------------------------------
drop function public.get_visible_live_positions();

create or replace function public.get_visible_live_positions()
returns table (
  user_id uuid, username text, display_name text, avatar_path text,
  lat double precision, lng double precision, accuracy_m real,
  recorded_at timestamptz, expires_at timestamptz,
  battery_level smallint, battery_charging boolean,
  bubble_radius_m integer, bubble_expires_at timestamptz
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
    b.radius_m, b.expires_at
  from public.live_positions lp
  join public.profiles p on p.id = lp.user_id
  left join public.location_bubbles b on b.user_id = lp.user_id and b.expires_at > now()
  where lp.user_id <> auth.uid() and public.can_see_live_position(lp.user_id);
$$;

-- -----------------------------------------------------------------------------
-- Trajets : pas de distance restante communiquée pendant une bulle.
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
    case when lp.user_id is not null and (t.owner_id = auth.uid() or not public.has_active_bubble(t.owner_id))
      then private.distance_m(lp.lat, lp.lng, t.dest_lat, t.dest_lng) end,
    lp.updated_at
  from public.trips t
  join public.profiles p on p.id = t.owner_id
  join public.location_shares s on s.id = t.share_id
  left join public.live_positions lp on lp.user_id = t.owner_id
  where t.arrived_at is null and t.cancelled_at is null and s.stopped_at is null
    and (t.owner_id = auth.uid() or public.is_share_recipient(t.share_id))
    and not public.is_blocked_between(auth.uid(), t.owner_id)
  order by t.owner_id = auth.uid() desc, t.expected_arrival_at;
$$;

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
    remaining := null;
    if not public.has_active_bubble(trip.owner_id) then
      select private.distance_m(lp.lat, lp.lng, trip.dest_lat, trip.dest_lng) into remaining
      from public.live_positions lp where lp.user_id = trip.owner_id;
    end if;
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

create or replace function public.purge_expired_bubbles()
returns void
language sql security definer set search_path = ''
as $$
  delete from public.location_bubbles where expires_at < now();
$$;

revoke execute on function public.purge_expired_bubbles() from public, anon, authenticated;
revoke execute on function public.check_trips() from public, anon, authenticated;
select cron.schedule('purge-expired-bubbles', '*/15 * * * *', 'select public.purge_expired_bubbles()');

grant execute on function public.start_bubble(double precision, double precision, integer, integer) to authenticated;
grant execute on function public.stop_bubble() to authenticated;
grant execute on function public.get_visible_live_positions() to authenticated;
grant execute on function public.list_trips() to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
