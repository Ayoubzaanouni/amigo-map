-- =============================================================================
-- Textes des notifications : plus courts, sans emoji ni formules d'incitation.
-- Les fonctions sont reprises à l'identique, seuls les libellés changent.
-- =============================================================================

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
        person || ' n''a plus que ' || p_battery_level || ' % de batterie.',
        jsonb_build_object('route', 'map', 'userId', me));
    end loop;
  end if;
  return true;
end;
$$;

create or replace function private.run_scheduled_notifications()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  ev record;
  participant uuid;
  share_id uuid;
begin
  -- Rappel la veille (si la sortie a été créée plus de 2 h avant son début).
  for ev in
    select * from public.events
    where status = 'scheduled' and reminder_day_sent_at is null
      and starts_at between now() + interval '2 hours' and now() + interval '24 hours'
  loop
    update public.events set reminder_day_sent_at = now() where id = ev.id;
    for participant in
      select ev.organizer_id union
      select invitee_id from public.event_invitations where event_id = ev.id and status in ('accepted', 'maybe')
    loop
      perform private.notify(participant, 'event_reminder', 'Rappel',
        '« ' || ev.title || ' » a lieu dans moins de 24 h', jsonb_build_object('eventId', ev.id));
    end loop;
  end loop;

  -- Rappel une heure avant.
  for ev in
    select * from public.events
    where status = 'scheduled' and reminder_hour_sent_at is null
      and starts_at between now() and now() + interval '1 hour'
  loop
    update public.events set reminder_hour_sent_at = now(), reminder_day_sent_at = coalesce(reminder_day_sent_at, now())
    where id = ev.id;
    for participant in
      select ev.organizer_id union
      select invitee_id from public.event_invitations where event_id = ev.id and status in ('accepted', 'maybe')
    loop
      perform private.notify(participant, 'event_reminder', 'Rappel',
        '« ' || ev.title || ' » commence dans moins d’une heure', jsonb_build_object('eventId', ev.id));
    end loop;
  end loop;

  -- Fin des partages de position expirés.
  for share_id in
    select id from public.location_shares
    where stopped_at is null and expires_at is not null and expires_at <= now() and end_notified_at is null
  loop
    perform private.notify_share_end(share_id);
  end loop;

  -- Rétention : notifications de plus de 90 jours.
  delete from public.notifications where created_at < now() - interval '90 days';
end;
$$;

create or replace function public.send_check_in(
  p_kind text,
  p_recipient_ids uuid[] default '{}',
  p_group_id uuid default null,
  p_message text default null,
  p_place_label text default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_accuracy_m real default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_id uuid;
  person text;
  title text;
  body text;
  recipient uuid;
  n integer;
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_group_id is not null and not public.is_group_member(p_group_id) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_recipient_ids, '{}')) rid
    where rid = me or not public.are_connected(me, rid) or public.is_blocked_between(me, rid)
  ) then
    raise exception 'recipients must be friends or group members' using errcode = '42501';
  end if;

  insert into public.check_ins (user_id, kind, message, place_label, lat, lng, accuracy_m)
  values (me, p_kind, nullif(btrim(p_message), ''), nullif(btrim(p_place_label), ''), p_lat, p_lng, p_accuracy_m)
  returning id into v_id;

  insert into public.check_in_recipients (check_in_id, recipient_id)
  select distinct v_id, rid
  from (
    select unnest(coalesce(p_recipient_ids, '{}')) as rid
    union
    select gm.user_id from public.group_members gm where p_group_id is not null and gm.group_id = p_group_id
  ) r
  where rid <> me and not public.is_blocked_between(me, rid);
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'no recipient' using errcode = '22023';
  end if;

  select display_name into person from public.profiles where id = me;
  title := case p_kind
    when 'arrived' then person || ' vient d''arriver'
    when 'safe' then person || ' va bien'
    else person || ' est en route' end;
  body := concat_ws(' · ',
    case when nullif(btrim(p_place_label), '') is not null then '📍 ' || btrim(p_place_label) end,
    nullif(btrim(p_message), ''),
    case when p_lat is not null then 'Position jointe' end);
  for recipient in select r.recipient_id from public.check_in_recipients r where r.check_in_id = v_id loop
    perform private.notify(recipient, 'check_in', title, coalesce(nullif(body, ''), 'Nouveau check-in'),
      jsonb_build_object('checkInId', v_id));
  end loop;
  return v_id;
end;
$$;

create or replace function public.request_check_in(p_user_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  person text;
begin
  if me is null or p_user_id = me or not public.are_connected(me, p_user_id)
     or public.is_blocked_between(me, p_user_id) then
    raise exception 'you can only ask your friends or group members' using errcode = '42501';
  end if;
  if exists (
    select 1 from private.check_in_requests q
    where q.requester_id = me and q.target_id = p_user_id and q.created_at > now() - interval '10 minutes'
  ) then
    raise exception 'request already sent recently' using errcode = 'P0429';
  end if;
  insert into private.check_in_requests (requester_id, target_id) values (me, p_user_id);
  select display_name into person from public.profiles where id = me;
  perform private.notify(p_user_id, 'check_in_request', 'Des nouvelles ?',
    person || ' demande si tout va bien.',
    jsonb_build_object('checkInRequestFrom', me));
end;
$$;

create or replace function public.add_emergency_contact(p_contact_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  person text;
begin
  if me is null or p_contact_id = me or not public.are_connected(me, p_contact_id)
     or public.is_blocked_between(me, p_contact_id) then
    raise exception 'emergency contacts must be friends or group members' using errcode = '42501';
  end if;
  if (select count(*) from public.emergency_contacts where owner_id = me) >= 10 then
    raise exception 'at most 10 emergency contacts' using errcode = '23514';
  end if;
  insert into public.emergency_contacts (owner_id, contact_id) values (me, p_contact_id)
  on conflict do nothing;
  if found then
    select display_name into person from public.profiles where id = me;
    perform private.notify(p_contact_id, 'emergency_contact_added', 'Contact d''urgence',
      person || ' vous compte parmi ses contacts d''urgence.',
      jsonb_build_object('route', 'safety'));
  end if;
end;
$$;

create or replace function public.trigger_sos(
  p_lat double precision default null,
  p_lng double precision default null,
  p_accuracy_m real default null,
  p_message text default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_id uuid;
  person text;
  recipient uuid;
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if not exists (select 1 from public.emergency_contacts where owner_id = me) then
    raise exception 'no emergency contact' using errcode = '22023';
  end if;

  -- Alerte déjà en cours : on met à jour la position et on renvoie la même.
  select id into v_id from public.sos_alerts where user_id = me and resolved_at is null;
  if v_id is not null then
    update public.sos_alerts set lat = coalesce(p_lat, lat), lng = coalesce(p_lng, lng),
      accuracy_m = coalesce(p_accuracy_m, accuracy_m)
    where id = v_id;
    return v_id;
  end if;

  insert into public.sos_alerts (user_id, lat, lng, accuracy_m, message)
  values (me, p_lat, p_lng, p_accuracy_m, nullif(btrim(p_message), ''))
  returning id into v_id;
  insert into public.sos_alert_recipients (alert_id, recipient_id)
  select v_id, c.contact_id from public.emergency_contacts c
  where c.owner_id = me and not public.is_blocked_between(me, c.contact_id);

  select display_name into person from public.profiles where id = me;
  for recipient in select r.recipient_id from public.sos_alert_recipients r where r.alert_id = v_id loop
    perform private.notify(recipient, 'sos', 'Alerte SOS de ' || person,
      person || ' a besoin d''aide' || case when p_lat is not null then '.' else '.' end,
      jsonb_build_object('sosId', v_id));
  end loop;
  return v_id;
end;
$$;

create or replace function public.report_place_event(p_place_id uuid, p_event text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  place public.saved_places;
  person text;
  recipient uuid;
  n integer := 0;
begin
  if p_event not in ('enter', 'exit') then
    raise exception 'invalid event' using errcode = '22023';
  end if;
  select * into place from public.saved_places where id = p_place_id and owner_id = me for update;
  if not found then
    raise exception 'place not found' using errcode = 'P0002';
  end if;
  -- Anti-rafale (bord de zone, GPS imprécis).
  if place.last_event = p_event and place.last_event_at > now() - interval '5 minutes' then
    return 0;
  end if;
  update public.saved_places set last_event = p_event, last_event_at = now() where id = p_place_id;

  select display_name into person from public.profiles where id = me;
  for recipient in
    select r.recipient_id from public.place_alert_recipients r
    where r.place_id = p_place_id and not public.is_blocked_between(me, r.recipient_id)
  loop
    perform private.notify(recipient,
      case when p_event = 'enter' then 'place_arrival' else 'place_departure' end::public.notification_type,
      place.emoji || ' ' || place.name,
      person || case when p_event = 'enter' then ' vient d''arriver à « ' else ' a quitté « ' end || place.name || ' »',
      jsonb_build_object('route', 'place-alerts'));
    n := n + 1;
  end loop;
  return n;
end;
$$;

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
          || ' min.' || battery_hint,
        jsonb_build_object('route', 'map', 'userId', lost.user_id));
    end loop;
    perform private.notify(lost.user_id, 'location_lost', 'Votre position n''est plus envoyée',
      'Vos proches ne reçoivent plus votre position depuis ' || minutes
        || ' min.',
      jsonb_build_object('route', 'live-share'));

    update public.live_positions set lost_notified_at = now() where user_id = lost.user_id;
    found_count := found_count + 1;
  end loop;
  return found_count;
end;
$$;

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
      || '.');
  return trip.id;
end;
$$;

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
    perform private.notify_trip(p_trip, person || ' vient d''arriver',
      'Arrivée à ' || p_trip.destination_label || ' à ' || private.paris_time(now()) || '.');
  else
    perform private.notify_trip(p_trip, person || ' a arrêté son trajet',
      'Le suivi vers ' || p_trip.destination_label || ' est terminé.');
  end if;
end;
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
    perform private.notify_trip(trip, person || ' est en retard',
      'Arrivée prévue à ' || private.paris_time(trip.expected_arrival_at) || ' à ' || trip.destination_label
        || coalesce('. Encore ' || case when remaining >= 1000 then round((remaining / 1000)::numeric, 1) || ' km'
                                       else round(remaining::numeric) || ' m' end || ' à vol d''oiseau', '')
        || '.');
    perform private.notify(trip.owner_id, 'trip', 'Trajet en retard',
      'Vous deviez arriver à ' || trip.destination_label || ' vers ' || private.paris_time(trip.expected_arrival_at)
        || '.',
      jsonb_build_object('route', 'trip', 'tripId', trip.id));
  end loop;
end;
$$;
