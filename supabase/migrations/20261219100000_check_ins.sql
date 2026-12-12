-- =============================================================================
-- Check-ins : « Je suis bien arrivé », « Tout va bien », « Je suis en route »,
-- et demande de nouvelles à un ami.
--
--  - Un check-in est envoyé VOLONTAIREMENT à des personnes choisies (amis ou
--    co-membres) et/ou à un groupe. La position est facultative (l'utilisateur
--    choisit de la joindre) ; sinon seul un libellé de lieu éventuel est envoyé.
--  - Visible par l'auteur et ses destinataires, effacé après 7 jours.
--  - Demande de nouvelles : simple notification, limitée à une par personne
--    toutes les 10 minutes (anti-harcèlement), refusée en cas de blocage.
-- =============================================================================

alter type public.notification_type add value if not exists 'check_in';
alter type public.notification_type add value if not exists 'check_in_request';

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null constraint check_ins_kind check (kind in ('arrived', 'safe', 'on_my_way')),
  message text constraint check_ins_message check (message is null or char_length(message) <= 140),
  place_label text constraint check_ins_place check (place_label is null or char_length(place_label) <= 120),
  lat double precision constraint check_ins_lat check (lat is null or lat between -90 and 90),
  lng double precision constraint check_ins_lng check (lng is null or lng between -180 and 180),
  accuracy_m real,
  created_at timestamptz not null default now(),
  constraint check_ins_coords check ((lat is null) = (lng is null))
);

create index check_ins_user_idx on public.check_ins (user_id, created_at desc);

create table public.check_in_recipients (
  check_in_id uuid not null references public.check_ins (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  primary key (check_in_id, recipient_id)
);

create index check_in_recipients_recipient_idx on public.check_in_recipients (recipient_id);

create table private.check_in_requests (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  target_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index check_in_requests_pair_idx on private.check_in_requests (requester_id, target_id, created_at desc);

alter table public.check_ins enable row level security;
alter table public.check_in_recipients enable row level security;
revoke all on public.check_ins, public.check_in_recipients from anon, authenticated;
grant select on public.check_ins, public.check_in_recipients to authenticated;

create or replace function public.is_check_in_recipient(p_check_in_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.check_in_recipients r
    where r.check_in_id = p_check_in_id and r.recipient_id = auth.uid()
  );
$$;

create policy "check_ins: auteur et destinataires"
  on public.check_ins for select to authenticated
  using (user_id = auth.uid() or public.is_check_in_recipient(id));
create policy "check_in_recipients: auteur et destinataire"
  on public.check_in_recipients for select to authenticated
  using (
    recipient_id = auth.uid()
    or exists (select 1 from public.check_ins c where c.id = check_in_id and c.user_id = auth.uid())
  );

-- -----------------------------------------------------------------------------
-- Envoi d'un check-in.
-- -----------------------------------------------------------------------------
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
    when 'arrived' then person || ' est bien arrivé·e'
    when 'safe' then person || ' va bien'
    else person || ' est en route' end;
  body := concat_ws(' · ',
    case when nullif(btrim(p_place_label), '') is not null then '📍 ' || btrim(p_place_label) end,
    nullif(btrim(p_message), ''),
    case when p_lat is not null then 'Position jointe' end);
  for recipient in select r.recipient_id from public.check_in_recipients r where r.check_in_id = v_id loop
    perform private.notify(recipient, 'check_in', title, coalesce(nullif(body, ''), 'Touchez pour voir'),
      jsonb_build_object('checkInId', v_id));
  end loop;
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Demande de nouvelles.
-- -----------------------------------------------------------------------------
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
    person || ' aimerait savoir si tout va bien. Touchez pour répondre.',
    jsonb_build_object('checkInRequestFrom', me));
end;
$$;

-- Check-ins reçus et envoyés (7 derniers jours).
create or replace function public.list_check_ins()
returns table (
  id uuid, user_id uuid, display_name text, avatar_path text, kind text, message text, place_label text,
  lat double precision, lng double precision, created_at timestamptz, is_mine boolean, recipient_names text[]
)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.user_id, p.display_name, p.avatar_path, c.kind, c.message, c.place_label,
    c.lat, c.lng, c.created_at, c.user_id = auth.uid(),
    case when c.user_id = auth.uid() then
      (select array_agg(rp.display_name order by rp.display_name)
       from public.check_in_recipients r join public.profiles rp on rp.id = r.recipient_id
       where r.check_in_id = c.id)
    end
  from public.check_ins c
  join public.profiles p on p.id = c.user_id
  where (c.user_id = auth.uid() or public.is_check_in_recipient(c.id))
    and c.created_at > now() - interval '7 days'
  order by c.created_at desc
  limit 100;
$$;

create or replace function public.purge_old_check_ins()
returns void
language sql security definer set search_path = ''
as $$
  delete from public.check_ins where created_at < now() - interval '7 days';
  delete from private.check_in_requests where created_at < now() - interval '1 day';
$$;

revoke execute on function public.purge_old_check_ins() from public, anon, authenticated;
select cron.schedule('purge-old-check-ins', '17 * * * *', 'select public.purge_old_check_ins()');

grant execute on function public.send_check_in(text, uuid[], uuid, text, text, double precision, double precision, real) to authenticated;
grant execute on function public.request_check_in(uuid) to authenticated;
grant execute on function public.list_check_ins() to authenticated;
grant execute on function public.is_check_in_recipient(uuid) to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
