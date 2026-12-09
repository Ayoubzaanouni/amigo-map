-- =============================================================================
-- Phase 5 : sorties (événements), réponses, notifications et rappels.
--
--  - Les sorties sont visibles par leur organisateur et leurs invités uniquement.
--  - Toute notification est d'abord une ligne de `notifications` (centre de
--    notifications dans l'app, temps réel). Si l'envoi push est configuré
--    (private.app_config), un trigger appelle l'Edge Function `send-push`
--    via pg_net ; la fonction respecte les préférences de l'utilisateur.
--  - Rappels et fin des partages expirés : jobs pg_cron.
-- =============================================================================

create type public.event_status as enum ('scheduled', 'cancelled');
create type public.rsvp_status as enum ('pending', 'accepted', 'declined', 'maybe');
create type public.notification_type as enum (
  'group_invitation',
  'group_invitation_accepted',
  'event_invitation',
  'event_response',
  'event_updated',
  'event_cancelled',
  'event_reminder',
  'chat_message',
  'location_share_started',
  'location_share_ended'
);

-- -----------------------------------------------------------------------------
-- Sorties.
-- -----------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid references public.groups (id) on delete set null,
  title text not null constraint events_title_length check (char_length(btrim(title)) between 1 and 100),
  description text constraint events_description_length check (char_length(description) <= 2000),
  place_name text constraint events_place_name_length check (char_length(place_name) <= 120),
  address text constraint events_address_length check (char_length(address) <= 200),
  lat double precision constraint events_lat check (lat between -90 and 90),
  lng double precision constraint events_lng check (lng between -180 and 180),
  starts_at timestamptz not null,
  ends_at timestamptz,
  extra_info text constraint events_extra_info_length check (char_length(extra_info) <= 1000),
  status public.event_status not null default 'scheduled',
  reminder_day_sent_at timestamptz,
  reminder_hour_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_coordinates check ((lat is null) = (lng is null)),
  constraint events_end_after_start check (ends_at is null or ends_at > starts_at)
);

create index events_organizer_idx on public.events (organizer_id);
create index events_starts_at_idx on public.events (starts_at) where status = 'scheduled';

create trigger events_set_updated_at
  before update on public.events
  for each row execute function public.set_updated_at();

create table public.event_invitations (
  event_id uuid not null references public.events (id) on delete cascade,
  invitee_id uuid not null references public.profiles (id) on delete cascade,
  status public.rsvp_status not null default 'pending',
  invited_at timestamptz not null default now(),
  responded_at timestamptz,
  primary key (event_id, invitee_id)
);

create index event_invitations_invitee_idx on public.event_invitations (invitee_id);

create or replace function public.is_event_participant(p_event_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.events e where e.id = p_event_id and e.organizer_id = auth.uid())
      or exists (select 1 from public.event_invitations i where i.event_id = p_event_id and i.invitee_id = auth.uid());
$$;

create or replace function public.is_event_organizer(p_event_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.events e where e.id = p_event_id and e.organizer_id = auth.uid());
$$;

grant execute on function public.is_event_participant(uuid) to authenticated;
grant execute on function public.is_event_organizer(uuid) to authenticated;

alter table public.events enable row level security;
alter table public.event_invitations enable row level security;
revoke all on public.events, public.event_invitations from anon, authenticated;
grant select on public.events, public.event_invitations to authenticated;

create policy "events: organisateur et invités"
  on public.events for select to authenticated
  using (public.is_event_participant(id));

create policy "event_invitations: participants de la sortie"
  on public.event_invitations for select to authenticated
  using (public.is_event_participant(event_id));

-- -----------------------------------------------------------------------------
-- Sorties : fonctions.
-- -----------------------------------------------------------------------------
create or replace function public.validate_event_input(
  p_title text, p_starts_at timestamptz, p_ends_at timestamptz, p_lat double precision, p_lng double precision
) returns void
language plpgsql immutable set search_path = ''
as $$
begin
  if p_title is null or char_length(btrim(p_title)) = 0 then
    raise exception 'title required' using errcode = '23514';
  end if;
  if p_ends_at is not null and p_ends_at <= p_starts_at then
    raise exception 'end must be after start' using errcode = '23514';
  end if;
  if (p_lat is null) <> (p_lng is null) then
    raise exception 'incomplete coordinates' using errcode = '23514';
  end if;
end;
$$;

revoke execute on function public.validate_event_input(text, timestamptz, timestamptz, double precision, double precision)
  from public, anon, authenticated;

-- Ajoute des invités (amis / co-membres) et, éventuellement, tout un groupe.
create or replace function public.invite_to_event(
  p_event_id uuid, p_invitee_ids uuid[] default '{}', p_whole_group_id uuid default null
)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  added integer;
begin
  if not public.is_event_organizer(p_event_id) then
    raise exception 'only the organizer can invite' using errcode = '42501';
  end if;
  if p_whole_group_id is not null and not public.is_group_member(p_whole_group_id) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_invitee_ids, '{}')) rid
    where rid <> me and not public.are_connected(me, rid)
  ) then
    raise exception 'invitees must be friends or group members' using errcode = '42501';
  end if;

  insert into public.event_invitations (event_id, invitee_id)
  select distinct p_event_id, rid
  from (
    select unnest(coalesce(p_invitee_ids, '{}')) as rid
    union
    select gm.user_id from public.group_members gm
    where p_whole_group_id is not null and gm.group_id = p_whole_group_id
  ) candidates
  where rid <> me
  on conflict do nothing;
  get diagnostics added = row_count;
  return added;
end;
$$;

create or replace function public.create_event(
  p_title text,
  p_starts_at timestamptz,
  p_description text default null,
  p_place_name text default null,
  p_address text default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_ends_at timestamptz default null,
  p_group_id uuid default null,
  p_extra_info text default null,
  p_invitee_ids uuid[] default '{}',
  p_invite_whole_group boolean default false
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  perform public.validate_event_input(p_title, p_starts_at, p_ends_at, p_lat, p_lng);
  if p_starts_at < now() - interval '5 minutes' then
    raise exception 'event must start in the future' using errcode = '23514';
  end if;
  if p_group_id is not null and not public.is_group_member(p_group_id) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;

  insert into public.events (organizer_id, group_id, title, description, place_name, address, lat, lng, starts_at, ends_at, extra_info)
  values (me, p_group_id, btrim(p_title), nullif(btrim(p_description), ''), nullif(btrim(p_place_name), ''),
          nullif(btrim(p_address), ''), p_lat, p_lng, p_starts_at, p_ends_at, nullif(btrim(p_extra_info), ''))
  returning id into new_id;

  perform public.invite_to_event(new_id, p_invitee_ids, case when p_invite_whole_group then p_group_id end);
  return new_id;
end;
$$;

create or replace function public.update_event(
  p_event_id uuid,
  p_title text,
  p_starts_at timestamptz,
  p_description text default null,
  p_place_name text default null,
  p_address text default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_ends_at timestamptz default null,
  p_extra_info text default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_event_organizer(p_event_id) then
    raise exception 'only the organizer can edit' using errcode = '42501';
  end if;
  perform public.validate_event_input(p_title, p_starts_at, p_ends_at, p_lat, p_lng);
  update public.events set
    title = btrim(p_title), description = nullif(btrim(p_description), ''),
    place_name = nullif(btrim(p_place_name), ''), address = nullif(btrim(p_address), ''),
    lat = p_lat, lng = p_lng, starts_at = p_starts_at, ends_at = p_ends_at,
    extra_info = nullif(btrim(p_extra_info), '')
  where id = p_event_id and status = 'scheduled';
  if not found then
    raise exception 'event cannot be edited' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.cancel_event(p_event_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_event_organizer(p_event_id) then
    raise exception 'only the organizer can cancel' using errcode = '42501';
  end if;
  update public.events set status = 'cancelled' where id = p_event_id and status = 'scheduled';
end;
$$;

create or replace function public.delete_event(p_event_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_event_organizer(p_event_id) then
    raise exception 'only the organizer can delete' using errcode = '42501';
  end if;
  delete from public.events where id = p_event_id;
end;
$$;

create or replace function public.respond_to_event(p_event_id uuid, p_status public.rsvp_status)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_status = 'pending' then
    raise exception 'invalid response' using errcode = '22023';
  end if;
  update public.event_invitations i set status = p_status, responded_at = now()
  from public.events e
  where i.event_id = p_event_id and i.invitee_id = auth.uid()
    and e.id = i.event_id and e.status = 'scheduled';
  if not found then
    raise exception 'invitation not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Liste de mes sorties (organisées ou reçues), à venir ou passées.
create or replace function public.list_my_events(p_past boolean default false)
returns table (
  id uuid, title text, place_name text, address text, lat double precision, lng double precision,
  starts_at timestamptz, ends_at timestamptz, status public.event_status,
  organizer_id uuid, organizer_name text, organizer_avatar_path text,
  group_id uuid, group_name text, group_color text,
  my_status text, accepted_count integer, maybe_count integer, declined_count integer, pending_count integer
)
language sql stable security definer set search_path = ''
as $$
  select e.id, e.title, e.place_name, e.address, e.lat, e.lng, e.starts_at, e.ends_at, e.status,
    e.organizer_id, p.display_name, p.avatar_path, g.id, g.name, g.color,
    case when e.organizer_id = auth.uid() then 'organizer'
         else (select i.status::text from public.event_invitations i where i.event_id = e.id and i.invitee_id = auth.uid()) end,
    (select count(*)::int from public.event_invitations i where i.event_id = e.id and i.status = 'accepted'),
    (select count(*)::int from public.event_invitations i where i.event_id = e.id and i.status = 'maybe'),
    (select count(*)::int from public.event_invitations i where i.event_id = e.id and i.status = 'declined'),
    (select count(*)::int from public.event_invitations i where i.event_id = e.id and i.status = 'pending')
  from public.events e
  join public.profiles p on p.id = e.organizer_id
  left join public.groups g on g.id = e.group_id
  where public.is_event_participant(e.id)
    and (case when p_past
           then coalesce(e.ends_at, e.starts_at + interval '3 hours') < now()
           else coalesce(e.ends_at, e.starts_at + interval '3 hours') >= now() end)
  order by case when p_past then null else e.starts_at end asc,
           case when p_past then e.starts_at end desc;
$$;

create or replace function public.get_event(p_event_id uuid)
returns table (
  id uuid, title text, description text, place_name text, address text,
  lat double precision, lng double precision, starts_at timestamptz, ends_at timestamptz,
  extra_info text, status public.event_status,
  organizer_id uuid, organizer_name text, organizer_avatar_path text,
  group_id uuid, group_name text, group_color text, my_status text
)
language sql stable security definer set search_path = ''
as $$
  select e.id, e.title, e.description, e.place_name, e.address, e.lat, e.lng, e.starts_at, e.ends_at,
    e.extra_info, e.status, e.organizer_id, p.display_name, p.avatar_path, g.id, g.name, g.color,
    case when e.organizer_id = auth.uid() then 'organizer'
         else (select i.status::text from public.event_invitations i where i.event_id = e.id and i.invitee_id = auth.uid()) end
  from public.events e
  join public.profiles p on p.id = e.organizer_id
  left join public.groups g on g.id = e.group_id
  where e.id = p_event_id and public.is_event_participant(e.id);
$$;

create or replace function public.list_event_participants(p_event_id uuid)
returns table (user_id uuid, username text, display_name text, avatar_path text, status text, responded_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.username::text, p.display_name, p.avatar_path, 'organizer', e.created_at
  from public.events e join public.profiles p on p.id = e.organizer_id
  where e.id = p_event_id and public.is_event_participant(p_event_id)
  union all
  select p.id, p.username::text, p.display_name, p.avatar_path, i.status::text, i.responded_at
  from public.event_invitations i join public.profiles p on p.id = i.invitee_id
  where i.event_id = p_event_id and public.is_event_participant(p_event_id);
$$;

grant execute on function public.invite_to_event(uuid, uuid[], uuid) to authenticated;
grant execute on function public.create_event(text, timestamptz, text, text, text, double precision, double precision, timestamptz, uuid, text, uuid[], boolean) to authenticated;
grant execute on function public.update_event(uuid, text, timestamptz, text, text, text, double precision, double precision, timestamptz, text) to authenticated;
grant execute on function public.cancel_event(uuid) to authenticated;
grant execute on function public.delete_event(uuid) to authenticated;
grant execute on function public.respond_to_event(uuid, public.rsvp_status) to authenticated;
grant execute on function public.list_my_events(boolean) to authenticated;
grant execute on function public.get_event(uuid) to authenticated;
grant execute on function public.list_event_participants(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Notifications, préférences, appareils.
-- -----------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.notification_type not null,
  title text not null,
  body text not null,
  data jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.notification_preferences (
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.notification_type not null,
  push_enabled boolean not null default true,
  primary key (user_id, type)
);

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  expo_push_token text not null unique constraint devices_token_format check (expo_push_token ~ '^Expo(nent)?PushToken\[.+\]$'),
  platform text not null constraint devices_platform check (platform in ('ios', 'android')),
  app_version text,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index devices_user_idx on public.devices (user_id);

alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.devices enable row level security;
revoke all on public.notifications, public.notification_preferences, public.devices from anon, authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant select, insert, update, delete on public.notification_preferences to authenticated;
grant select, delete on public.devices to authenticated;

create policy "notifications: les siennes"
  on public.notifications for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notification_preferences: les siennes"
  on public.notification_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "devices: les siens"
  on public.devices for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter publication supabase_realtime add table public.notifications;

-- Enregistre l'appareil (un jeton appartient à un seul compte : changement de
-- compte sur le même téléphone = transfert du jeton).
create or replace function public.register_device(p_token text, p_platform text, p_app_version text default null)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.devices (user_id, expo_push_token, platform, app_version, last_seen_at)
  values (auth.uid(), p_token, p_platform, p_app_version, now())
  on conflict (expo_push_token) do update set
    user_id = auth.uid(), platform = excluded.platform,
    app_version = excluded.app_version, last_seen_at = now();
$$;

create or replace function public.unregister_device(p_token text)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.devices where expo_push_token = p_token and user_id = auth.uid();
$$;

create or replace function public.mark_all_notifications_read()
returns void
language sql security definer set search_path = ''
as $$
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null;
$$;

grant execute on function public.register_device(text, text, text) to authenticated;
grant execute on function public.unregister_device(text) to authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;

-- -----------------------------------------------------------------------------
-- Schéma privé (non exposé par l'API) : configuration et fonctions internes.
-- -----------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Valeurs propres à chaque environnement, insérées hors migrations :
--   functions_url       ex. https://<ref>.supabase.co/functions/v1
--   push_webhook_secret secret partagé avec l'Edge Function send-push
create table private.app_config (key text primary key, value text not null);

create or replace function private.notify(
  p_user_id uuid, p_type public.notification_type, p_title text, p_body text, p_data jsonb default '{}'
)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.notifications (user_id, type, title, body, data)
  values (p_user_id, p_type, left(p_title, 120), left(p_body, 300), coalesce(p_data, '{}'));
$$;

create extension if not exists pg_net with schema extensions;

-- Envoi push asynchrone (pg_net) vers l'Edge Function, si configuré.
create or replace function private.dispatch_push()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  fn_url text;
  secret text;
begin
  select value into fn_url from private.app_config where key = 'functions_url';
  select value into secret from private.app_config where key = 'push_webhook_secret';
  if fn_url is null or secret is null then
    return null;
  end if;
  perform net.http_post(
    url := fn_url || '/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret),
    body := jsonb_build_object('notification_id', new.id)
  );
  return null;
end;
$$;

create trigger notifications_dispatch_push
  after insert on public.notifications
  for each row execute function private.dispatch_push();

-- -----------------------------------------------------------------------------
-- Génération des notifications.
-- -----------------------------------------------------------------------------
create or replace function private.on_group_invitation()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  group_name text;
  person text;
begin
  select name into group_name from public.groups where id = new.group_id;
  if tg_op = 'INSERT' and new.status = 'pending' then
    select display_name into person from public.profiles where id = new.inviter_id;
    perform private.notify(new.invitee_id, 'group_invitation', 'Invitation à un groupe',
      coalesce(person, 'Quelqu’un') || ' vous invite à rejoindre « ' || group_name || ' »',
      jsonb_build_object('groupId', new.group_id, 'invitationId', new.id));
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' and new.inviter_id is not null then
    select display_name into person from public.profiles where id = new.invitee_id;
    perform private.notify(new.inviter_id, 'group_invitation_accepted', 'Invitation acceptée',
      person || ' a rejoint « ' || group_name || ' »', jsonb_build_object('groupId', new.group_id));
  end if;
  return null;
end;
$$;

create trigger group_invitations_notify
  after insert or update of status on public.group_invitations
  for each row execute function private.on_group_invitation();

create or replace function private.on_event_invitation()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  ev public.events;
  person text;
  answer text;
begin
  select * into ev from public.events where id = new.event_id;
  if tg_op = 'INSERT' then
    if ev.status = 'scheduled' and ev.starts_at > now() then
      select display_name into person from public.profiles where id = ev.organizer_id;
      perform private.notify(new.invitee_id, 'event_invitation', 'Nouvelle sortie',
        person || ' vous invite : « ' || ev.title || ' »', jsonb_build_object('eventId', ev.id));
    end if;
  elsif new.status is distinct from old.status and new.status <> 'pending' then
    select display_name into person from public.profiles where id = new.invitee_id;
    answer := case new.status when 'accepted' then 'participe' when 'declined' then 'ne participe pas' else 'participera peut-être' end;
    perform private.notify(ev.organizer_id, 'event_response', 'Nouvelle réponse',
      person || ' ' || answer || ' à « ' || ev.title || ' »', jsonb_build_object('eventId', ev.id));
  end if;
  return null;
end;
$$;

create trigger event_invitations_notify
  after insert or update of status on public.event_invitations
  for each row execute function private.on_event_invitation();

create or replace function private.on_event_change()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  changes text[] := '{}';
  invitee uuid;
begin
  if old.status = 'scheduled' and new.status = 'cancelled' then
    for invitee in select invitee_id from public.event_invitations where event_id = new.id loop
      perform private.notify(invitee, 'event_cancelled', 'Sortie annulée',
        '« ' || new.title || ' » a été annulée', jsonb_build_object('eventId', new.id));
    end loop;
    return null;
  end if;
  if new.status <> 'scheduled' then
    return null;
  end if;
  if new.starts_at is distinct from old.starts_at or new.ends_at is distinct from old.ends_at then
    changes := array_append(changes, 'nouvel horaire');
  end if;
  if new.place_name is distinct from old.place_name or new.address is distinct from old.address
     or new.lat is distinct from old.lat or new.lng is distinct from old.lng then
    changes := array_append(changes, 'nouveau lieu');
  end if;
  if new.title is distinct from old.title or new.description is distinct from old.description
     or new.extra_info is distinct from old.extra_info then
    changes := array_append(changes, 'informations mises à jour');
  end if;
  if cardinality(changes) = 0 then
    return null;
  end if;
  for invitee in select invitee_id from public.event_invitations where event_id = new.id and status <> 'declined' loop
    perform private.notify(invitee, 'event_updated', 'Sortie modifiée',
      '« ' || new.title || ' » : ' || array_to_string(changes, ', '), jsonb_build_object('eventId', new.id));
  end loop;
  return null;
end;
$$;

create trigger events_notify_changes
  after update on public.events
  for each row execute function private.on_event_change();

-- Un changement d'horaire réarme les rappels.
create or replace function private.reset_event_reminders()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.starts_at is distinct from old.starts_at then
    new.reminder_day_sent_at := null;
    new.reminder_hour_sent_at := null;
  end if;
  return new;
end;
$$;

create trigger events_reset_reminders
  before update of starts_at on public.events
  for each row execute function private.reset_event_reminders();

-- Partage de position : début (par destinataire) et fin (arrêt ou expiration).
alter table public.location_shares add column end_notified_at timestamptz;

create or replace function private.on_share_recipient()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  person text;
begin
  select p.display_name into person
  from public.location_shares s join public.profiles p on p.id = s.owner_id
  where s.id = new.share_id;
  perform private.notify(new.recipient_id, 'location_share_started', 'Position partagée',
    person || ' partage sa position en direct avec vous', jsonb_build_object('route', 'map'));
  return null;
end;
$$;

create trigger location_share_recipients_notify
  after insert on public.location_share_recipients
  for each row execute function private.on_share_recipient();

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
  select p.display_name into person
  from public.location_shares s join public.profiles p on p.id = s.owner_id where s.id = p_share_id;
  for recipient in select recipient_id from public.location_share_recipients where share_id = p_share_id loop
    perform private.notify(recipient, 'location_share_ended', 'Partage terminé',
      person || ' ne partage plus sa position', jsonb_build_object('route', 'map'));
  end loop;
end;
$$;

create or replace function private.on_share_stopped()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.stopped_at is null and new.stopped_at is not null then
    perform private.notify_share_end(new.id);
  end if;
  return null;
end;
$$;

create trigger location_shares_notify_stop
  after update of stopped_at on public.location_shares
  for each row execute function private.on_share_stopped();

-- -----------------------------------------------------------------------------
-- Tâches planifiées.
-- -----------------------------------------------------------------------------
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
      perform private.notify(participant, 'event_reminder', 'C’est bientôt !',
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

select cron.schedule('scheduled-notifications', '* * * * *', 'select private.run_scheduled_notifications()');

-- Les nouvelles fonctions publiques ne sont pas exécutables par anon.
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
