-- =============================================================================
-- Niveau de batterie pendant un partage de position en direct.
--
--  - La batterie n'est envoyée QUE pendant un partage actif (avec la position)
--    et n'est visible que par les destinataires de ce partage.
--  - Alerte « batterie faible » : quand le niveau passe sous 15 % (hors charge),
--    les destinataires sont prévenus une fois (au franchissement du seuil) :
--    la position risque de s'arrêter bientôt.
-- =============================================================================

alter type public.notification_type add value if not exists 'low_battery';

alter table public.live_positions
  add column battery_level smallint
    constraint live_positions_battery check (battery_level is null or battery_level between 0 and 100),
  add column battery_charging boolean;

-- Remplace la version sans batterie (nouvelle signature).
drop function public.update_live_position(double precision, double precision, real, real, real, timestamptz);

create or replace function public.update_live_position(
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m real default null,
  p_heading real default null,
  p_speed real default null,
  p_recorded_at timestamptz default now(),
  p_battery_level smallint default null,
  p_battery_charging boolean default null
)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  previous_level smallint;
  person text;
  recipient uuid;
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
  if p_battery_level is not null and (p_battery_level < 0 or p_battery_level > 100) then
    raise exception 'invalid battery level' using errcode = '22023';
  end if;

  select battery_level into previous_level from public.live_positions where user_id = me;

  insert into public.live_positions as lp (
    user_id, lat, lng, accuracy_m, heading, speed, recorded_at, updated_at, battery_level, battery_charging
  )
  values (me, p_lat, p_lng, p_accuracy_m, p_heading, p_speed, p_recorded_at, now(), p_battery_level, p_battery_charging)
  on conflict (user_id) do update set
    lat = excluded.lat, lng = excluded.lng, accuracy_m = excluded.accuracy_m,
    heading = excluded.heading, speed = excluded.speed,
    recorded_at = excluded.recorded_at, updated_at = now(),
    battery_level = coalesce(excluded.battery_level, lp.battery_level),
    battery_charging = coalesce(excluded.battery_charging, lp.battery_charging)
  -- Ignore une position plus ancienne que celle déjà connue (envois désordonnés).
  where excluded.recorded_at >= lp.recorded_at;

  -- Franchissement du seuil de 15 % : une seule alerte par descente.
  if p_battery_level is not null and p_battery_level <= 15 and not coalesce(p_battery_charging, false)
     and (previous_level is null or previous_level > 15) then
    select display_name into person from public.profiles where id = me;
    for recipient in
      select distinct r.recipient_id
      from public.location_shares s
      join public.location_share_recipients r on r.share_id = s.id
      where s.owner_id = me and s.stopped_at is null and (s.expires_at is null or s.expires_at > now())
    loop
      perform private.notify(recipient, 'low_battery', 'Batterie faible',
        person || ' n''a plus que ' || p_battery_level || ' % de batterie : sa position pourrait bientôt s''arrêter.',
        jsonb_build_object('route', 'map', 'userId', me));
    end loop;
  end if;
  return true;
end;
$$;

-- Positions en direct visibles (hors la sienne), avec la batterie.
drop function public.get_visible_live_positions();

create or replace function public.get_visible_live_positions()
returns table (
  user_id uuid, username text, display_name text, avatar_path text,
  lat double precision, lng double precision, accuracy_m real,
  recorded_at timestamptz, expires_at timestamptz,
  battery_level smallint, battery_charging boolean
)
language sql stable security definer set search_path = ''
as $$
  select lp.user_id, p.username::text, p.display_name, p.avatar_path,
    lp.lat, lp.lng, lp.accuracy_m, lp.recorded_at,
    (select case when bool_or(s.expires_at is null) then null else max(s.expires_at) end
       from public.location_shares s
       join public.location_share_recipients r on r.share_id = s.id
       where s.owner_id = lp.user_id and r.recipient_id = auth.uid()
         and s.stopped_at is null and (s.expires_at is null or s.expires_at > now())),
    lp.battery_level, lp.battery_charging
  from public.live_positions lp
  join public.profiles p on p.id = lp.user_id
  where lp.user_id <> auth.uid() and public.can_see_live_position(lp.user_id);
$$;

grant execute on function public.update_live_position(
  double precision, double precision, real, real, real, timestamptz, smallint, boolean
) to authenticated;
grant execute on function public.get_visible_live_positions() to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
