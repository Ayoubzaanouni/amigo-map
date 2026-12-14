-- =============================================================================
-- Alerte « position perdue » pendant un partage en direct (inspiré de Life360).
--
--  - L'app envoie une position à chaque déplacement de 50 m, et au moins toutes
--    les 4 minutes à l'arrêt (signal de vie).
--  - Sans aucune réception depuis 15 minutes alors qu'un partage est actif, les
--    destinataires sont prévenus (téléphone éteint, sans réseau, app fermée),
--    ainsi que la personne elle-même. Une seule alerte par coupure.
--  - Quand une position arrive de nouveau, les destinataires sont rassurés.
--  - Vérification par pg_cron toutes les 5 minutes.
-- =============================================================================

alter type public.notification_type add value if not exists 'location_lost';

alter table public.live_positions add column lost_notified_at timestamptz;

-- Destinataires des partages actifs d'une personne.
create or replace function private.active_share_recipients(p_owner uuid)
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select distinct r.recipient_id
  from public.location_shares s
  join public.location_share_recipients r on r.share_id = s.id
  where s.owner_id = p_owner and s.stopped_at is null and (s.expires_at is null or s.expires_at > now());
$$;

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
  was_lost timestamptz;
  applied boolean;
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

  select battery_level, lost_notified_at into previous_level, was_lost
  from public.live_positions where user_id = me;

  insert into public.live_positions as lp (
    user_id, lat, lng, accuracy_m, heading, speed, recorded_at, updated_at, battery_level, battery_charging
  )
  values (me, p_lat, p_lng, p_accuracy_m, p_heading, p_speed, p_recorded_at, now(), p_battery_level, p_battery_charging)
  on conflict (user_id) do update set
    lat = excluded.lat, lng = excluded.lng, accuracy_m = excluded.accuracy_m,
    heading = excluded.heading, speed = excluded.speed,
    recorded_at = excluded.recorded_at, updated_at = now(),
    battery_level = coalesce(excluded.battery_level, lp.battery_level),
    battery_charging = coalesce(excluded.battery_charging, lp.battery_charging),
    lost_notified_at = null
  -- Ignore une position plus ancienne que celle déjà connue (envois désordonnés).
  where excluded.recorded_at >= lp.recorded_at;
  applied := found;

  select display_name into person from public.profiles where id = me;

  -- Position de retour après une alerte « position perdue ».
  if was_lost is not null and applied then
    for recipient in select * from private.active_share_recipients(me) loop
      perform private.notify(recipient, 'location_lost', 'Position retrouvée',
        'La position de ' || person || ' est de nouveau reçue.',
        jsonb_build_object('route', 'map', 'userId', me));
    end loop;
  end if;

  -- Franchissement du seuil de 15 % : une seule alerte par descente.
  if p_battery_level is not null and p_battery_level <= 15 and not coalesce(p_battery_charging, false)
     and (previous_level is null or previous_level > 15) then
    for recipient in select * from private.active_share_recipients(me) loop
      perform private.notify(recipient, 'low_battery', 'Batterie faible',
        person || ' n''a plus que ' || p_battery_level || ' % de batterie : sa position pourrait bientôt s''arrêter.',
        jsonb_build_object('route', 'map', 'userId', me));
    end loop;
  end if;
  return true;
end;
$$;

-- -----------------------------------------------------------------------------
-- Détection des positions perdues (pg_cron, toutes les 5 minutes).
-- Renvoie le nombre de coupures détectées.
-- -----------------------------------------------------------------------------
create or replace function public.check_lost_positions()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  lost record;
  recipient uuid;
  minutes integer;
  battery_hint text;
  found_count integer := 0;
begin
  for lost in
    select lp.user_id, lp.updated_at, lp.battery_level, lp.battery_charging, p.display_name
    from public.live_positions lp
    join public.profiles p on p.id = lp.user_id
    where lp.lost_notified_at is null
      and lp.updated_at < now() - interval '15 minutes'
      and exists (
        select 1 from public.location_shares s
        where s.owner_id = lp.user_id and s.stopped_at is null and (s.expires_at is null or s.expires_at > now())
      )
    for update of lp skip locked
  loop
    minutes := floor(extract(epoch from now() - lost.updated_at) / 60);
    battery_hint := case
      when lost.battery_level is not null and lost.battery_level <= 15 and not coalesce(lost.battery_charging, false)
        then ' Batterie à ' || lost.battery_level || ' % au dernier envoi.'
      else '' end;

    for recipient in select * from private.active_share_recipients(lost.user_id) loop
      perform private.notify(recipient, 'location_lost', 'Position perdue',
        'Plus de position de ' || lost.display_name || ' depuis ' || minutes
          || ' min (téléphone éteint, sans réseau ou app fermée).' || battery_hint,
        jsonb_build_object('route', 'map', 'userId', lost.user_id));
    end loop;
    perform private.notify(lost.user_id, 'location_lost', 'Votre position n''est plus envoyée',
      'Vos proches ne reçoivent plus votre position depuis ' || minutes
        || ' min. Ouvrez Amigo pour reprendre le partage.',
      jsonb_build_object('route', 'live-share'));

    update public.live_positions set lost_notified_at = now() where user_id = lost.user_id;
    found_count := found_count + 1;
  end loop;
  return found_count;
end;
$$;

revoke execute on function public.check_lost_positions() from public, anon, authenticated;
revoke execute on function private.active_share_recipients(uuid) from public, anon, authenticated;
select cron.schedule('check-lost-positions', '*/5 * * * *', 'select public.check_lost_positions()');

grant execute on function public.update_live_position(
  double precision, double precision, real, real, real, timestamptz, smallint, boolean
) to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
