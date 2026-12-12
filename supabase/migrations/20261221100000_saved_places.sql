-- =============================================================================
-- Lieux enregistrés et alertes d'arrivée / de départ (géorepérage).
--
--  - Chacun enregistre jusqu'à 10 lieux (maison, travail, salle de sport…).
--    Leurs coordonnées ne sont visibles QUE par leur propriétaire.
--  - Pour chaque lieu, le propriétaire choisit qui prévenir (amis ou
--    co-membres). Les destinataires ne connaissent que le NOM du lieu, jamais
--    ses coordonnées, et voient qui les prévient (transparence).
--  - La détection se fait sur le téléphone du propriétaire (géorepérage du
--    système) : seul l'événement « arrivé à / parti de <nom> » est envoyé.
--  - Anti-rafale : un même événement pour un lieu est ignoré pendant 5 min.
-- =============================================================================

alter type public.notification_type add value if not exists 'place_arrival';
alter type public.notification_type add value if not exists 'place_departure';

create table public.saved_places (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null constraint saved_places_name check (char_length(btrim(name)) between 1 and 50),
  emoji text not null default '📍' constraint saved_places_emoji check (char_length(emoji) between 1 and 8),
  lat double precision not null constraint saved_places_lat check (lat between -90 and 90),
  lng double precision not null constraint saved_places_lng check (lng between -180 and 180),
  radius_m integer not null default 150 constraint saved_places_radius check (radius_m between 50 and 2000),
  last_event text constraint saved_places_last_event check (last_event in ('enter', 'exit')),
  last_event_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index saved_places_owner_idx on public.saved_places (owner_id);

create trigger saved_places_set_updated_at
  before update on public.saved_places
  for each row execute function public.set_updated_at();

create table public.place_alert_recipients (
  place_id uuid not null references public.saved_places (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  primary key (place_id, recipient_id)
);

create index place_alert_recipients_recipient_idx on public.place_alert_recipients (recipient_id);

-- Lecture directe : propriétaire uniquement. Destinataires : via fonction (sans coordonnées).
alter table public.saved_places enable row level security;
alter table public.place_alert_recipients enable row level security;
revoke all on public.saved_places, public.place_alert_recipients from anon, authenticated;
grant select on public.saved_places, public.place_alert_recipients to authenticated;

create policy "saved_places: propriétaire"
  on public.saved_places for select to authenticated
  using (owner_id = auth.uid());
create policy "place_alert_recipients: propriétaire du lieu"
  on public.place_alert_recipients for select to authenticated
  using (exists (select 1 from public.saved_places p where p.id = place_id and p.owner_id = auth.uid()));

-- -----------------------------------------------------------------------------
-- Gestion des lieux.
-- -----------------------------------------------------------------------------
create or replace function private.set_place_recipients(p_place_id uuid, p_recipient_ids uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if exists (
    select 1 from unnest(coalesce(p_recipient_ids, '{}')) rid
    where rid = me or not public.are_connected(me, rid) or public.is_blocked_between(me, rid)
  ) then
    raise exception 'recipients must be friends or group members' using errcode = '42501';
  end if;
  delete from public.place_alert_recipients where place_id = p_place_id;
  insert into public.place_alert_recipients (place_id, recipient_id)
  select distinct p_place_id, rid from unnest(coalesce(p_recipient_ids, '{}')) rid;
end;
$$;

create or replace function public.save_place(
  p_name text,
  p_lat double precision,
  p_lng double precision,
  p_radius_m integer default 150,
  p_emoji text default '📍',
  p_recipient_ids uuid[] default '{}',
  p_place_id uuid default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_id uuid;
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_place_id is null then
    if (select count(*) from public.saved_places where owner_id = me) >= 10 then
      raise exception 'at most 10 places' using errcode = '23514';
    end if;
    insert into public.saved_places (owner_id, name, emoji, lat, lng, radius_m)
    values (me, btrim(p_name), coalesce(nullif(btrim(p_emoji), ''), '📍'), p_lat, p_lng, coalesce(p_radius_m, 150))
    returning id into v_id;
  else
    update public.saved_places set
      name = btrim(p_name), emoji = coalesce(nullif(btrim(p_emoji), ''), '📍'),
      lat = p_lat, lng = p_lng, radius_m = coalesce(p_radius_m, 150)
    where id = p_place_id and owner_id = me
    returning id into v_id;
    if v_id is null then
      raise exception 'place not found' using errcode = 'P0002';
    end if;
  end if;
  perform private.set_place_recipients(v_id, p_recipient_ids);
  return v_id;
end;
$$;

create or replace function public.delete_place(p_place_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.saved_places where id = p_place_id and owner_id = auth.uid();
  if not found then
    raise exception 'place not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Mes lieux, avec les destinataires des alertes.
create or replace function public.list_my_places()
returns table (
  id uuid, name text, emoji text, lat double precision, lng double precision, radius_m integer,
  recipient_ids uuid[], recipient_names text[]
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.name, p.emoji, p.lat, p.lng, p.radius_m,
    coalesce(array_agg(r.recipient_id order by pr.display_name) filter (where r.recipient_id is not null), '{}'),
    coalesce(array_agg(pr.display_name order by pr.display_name) filter (where r.recipient_id is not null), '{}')
  from public.saved_places p
  left join public.place_alert_recipients r on r.place_id = p.id
  left join public.profiles pr on pr.id = r.recipient_id
  where p.owner_id = auth.uid()
  group by p.id
  order by p.created_at;
$$;

-- Transparence : qui me prévient de ses arrivées et départs (nom du lieu seulement).
create or replace function public.list_place_alerts_for_me()
returns table (owner_id uuid, owner_name text, avatar_path text, place_id uuid, place_name text, emoji text)
language sql stable security definer set search_path = ''
as $$
  select p.owner_id, o.display_name, o.avatar_path, p.id, p.name, p.emoji
  from public.place_alert_recipients r
  join public.saved_places p on p.id = r.place_id
  join public.profiles o on o.id = p.owner_id
  where r.recipient_id = auth.uid()
  order by o.display_name, p.name;
$$;

-- Ne plus être prévenu par quelqu'un pour un lieu.
create or replace function public.mute_place_alert(p_place_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.place_alert_recipients where place_id = p_place_id and recipient_id = auth.uid();
$$;

-- -----------------------------------------------------------------------------
-- Événement détecté par le téléphone. Renvoie le nombre de personnes prévenues.
-- -----------------------------------------------------------------------------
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
      person || case when p_event = 'enter' then ' est arrivé·e à « ' else ' a quitté « ' end || place.name || ' »',
      jsonb_build_object('route', 'place-alerts'));
    n := n + 1;
  end loop;
  return n;
end;
$$;

grant execute on function public.save_place(text, double precision, double precision, integer, text, uuid[], uuid) to authenticated;
grant execute on function public.delete_place(uuid) to authenticated;
grant execute on function public.list_my_places() to authenticated;
grant execute on function public.list_place_alerts_for_me() to authenticated;
grant execute on function public.mute_place_alert(uuid) to authenticated;
grant execute on function public.report_place_event(uuid, text) to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
