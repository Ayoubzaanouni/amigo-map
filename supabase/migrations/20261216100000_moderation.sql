-- =============================================================================
-- Modération : bloquer et signaler un utilisateur (exigé par l'App Store,
-- règle 1.2, et par Google Play pour les contenus créés par les utilisateurs).
--
-- Bloquer quelqu'un (effet immédiat, dans les deux sens) :
--  - supprime l'amitié et les autorisations de localisation accordées ;
--  - empêche demandes d'ami, invitations (groupe, sortie, lien) et partages de
--    position entre les deux personnes ;
--  - coupe la visibilité de la localisation et du profil complet ;
--  - masque, pour celui qui bloque, les messages de la personne bloquée et les
--    notifications qu'elle génère.
-- Bloquer est silencieux : la personne bloquée n'est pas prévenue.
--
-- Signaler : crée un signalement traité par l'équipe de modération (voir
-- docs/MODERATION.md). Un message signalé par 3 personnes différentes est
-- masqué automatiquement en attendant l'examen.
-- =============================================================================

create table public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);

create index user_blocks_blocked_idx on public.user_blocks (blocked_id);

create type public.report_reason as enum ('spam', 'harassment', 'inappropriate', 'impersonation', 'other');
create type public.report_status as enum ('open', 'resolved', 'dismissed');

create table public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  reported_user_id uuid not null references public.profiles (id) on delete cascade,
  message_id uuid references public.messages (id) on delete set null,
  reason public.report_reason not null,
  details text constraint user_reports_details_length check (char_length(details) <= 500),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index user_reports_open_idx on public.user_reports (created_at) where status = 'open';
-- Un seul signalement par personne et par message.
create unique index user_reports_one_per_message_idx
  on public.user_reports (reporter_id, message_id) where message_id is not null;

alter table public.messages add column hidden_at timestamptz;

alter table public.user_blocks enable row level security;
alter table public.user_reports enable row level security;
revoke all on public.user_blocks, public.user_reports from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Aide : un blocage existe-t-il entre deux personnes (dans un sens ou l'autre) ?
-- -----------------------------------------------------------------------------
create or replace function public.is_blocked_between(user_a uuid, user_b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = user_a and b.blocked_id = user_b)
       or (b.blocker_id = user_b and b.blocked_id = user_a)
  );
$$;

grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Bloquer / débloquer / liste.
-- -----------------------------------------------------------------------------
create or replace function public.block_user(p_user_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_user_id is null or p_user_id = me then
    raise exception 'invalid target' using errcode = '22023';
  end if;
  insert into public.user_blocks (blocker_id, blocked_id) values (me, p_user_id)
  on conflict do nothing;

  delete from public.friendships
  where user_a = least(me, p_user_id) and user_b = greatest(me, p_user_id);
  -- Plus aucune autorisation directe de localisation, dans les deux sens.
  delete from public.location_grants
  where (owner_id = me and grantee_user_id = p_user_id)
     or (owner_id = p_user_id and grantee_user_id = me);
  -- Fin des partages en direct entre les deux personnes.
  delete from public.location_share_recipients r
  using public.location_shares s
  where r.share_id = s.id
    and ((s.owner_id = me and r.recipient_id = p_user_id) or (s.owner_id = p_user_id and r.recipient_id = me));
  -- Invitations en attente entre les deux personnes.
  update public.group_invitations set status = 'cancelled', responded_at = now()
  where status = 'pending'
    and ((inviter_id = me and invitee_id = p_user_id) or (inviter_id = p_user_id and invitee_id = me));
end;
$$;

create or replace function public.unblock_user(p_user_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.user_blocks where blocker_id = auth.uid() and blocked_id = p_user_id;
$$;

create or replace function public.list_blocked_users()
returns table (user_id uuid, username text, display_name text, avatar_path text, blocked_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.username::text, p.display_name, p.avatar_path, b.created_at
  from public.user_blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc;
$$;

-- -----------------------------------------------------------------------------
-- Signaler.
-- -----------------------------------------------------------------------------
create or replace function public.report_user(
  p_user_id uuid,
  p_reason public.report_reason,
  p_details text default null,
  p_message_id uuid default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  report_id uuid;
  msg public.messages;
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_user_id = me then raise exception 'cannot report yourself' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;
  if p_message_id is not null then
    select * into msg from public.messages where id = p_message_id;
    -- On ne signale qu'un message que l'on peut lire, écrit par la personne visée.
    if not found or msg.sender_id is distinct from p_user_id
       or not public.is_conversation_member(msg.conversation_id) then
      raise exception 'message not found' using errcode = 'P0002';
    end if;
  end if;

  insert into public.user_reports (reporter_id, reported_user_id, message_id, reason, details)
  values (me, p_user_id, p_message_id, p_reason, nullif(btrim(p_details), ''))
  on conflict (reporter_id, message_id) where message_id is not null do nothing
  returning id into report_id;

  -- Masquage automatique d'un message signalé par 3 personnes différentes.
  if p_message_id is not null and (
    select count(distinct reporter_id) from public.user_reports where message_id = p_message_id
  ) >= 3 then
    update public.messages set hidden_at = now() where id = p_message_id and hidden_at is null;
  end if;
  return report_id;
end;
$$;

grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.list_blocked_users() to authenticated;
grant execute on function public.report_user(uuid, public.report_reason, text, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Application du blocage aux règles existantes.
-- -----------------------------------------------------------------------------

-- Profils : une personne bloquée (ou qui vous a bloqué) n'est plus « en relation ».
create or replace function public.are_connected(user_a uuid, user_b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select user_a = user_b
    or (
      not public.is_blocked_between(user_a, user_b)
      and (
        public.are_friends(user_a, user_b)
        or exists (
          select 1
          from public.group_members ga
          join public.group_members gb on gb.group_id = ga.group_id
          where ga.user_id = are_connected.user_a and gb.user_id = are_connected.user_b
        )
      )
    );
$$;

-- Localisation : aucun accès en cas de blocage, même via un groupe autorisé.
create or replace function public.location_access_level(p_owner uuid, p_viewer uuid default auth.uid())
returns text
language sql stable security definer set search_path = ''
as $$
  select case
    when p_owner = p_viewer then 'precise'
    when public.is_blocked_between(p_owner, p_viewer) then 'none'
    else coalesce((
      select max(lg.precision_level)::text
      from public.location_grants lg
      where lg.owner_id = p_owner
        and (
          lg.grantee_user_id = p_viewer
          or exists (
            select 1
            from public.group_members viewer_m
            join public.group_members owner_m on owner_m.group_id = viewer_m.group_id
            where viewer_m.group_id = lg.grantee_group_id
              and viewer_m.user_id = p_viewer
              and owner_m.user_id = p_owner
          )
        )
    ), 'none')
  end;
$$;

create or replace function public.can_see_live_position(p_owner uuid, p_viewer uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_owner = p_viewer or (
    not public.is_blocked_between(p_owner, p_viewer)
    and exists (
      select 1
      from public.location_shares s
      join public.location_share_recipients r on r.share_id = s.id
      where s.owner_id = p_owner and r.recipient_id = p_viewer
        and s.stopped_at is null and (s.expires_at is null or s.expires_at > now())
    )
  );
$$;

-- Chat : messages de personnes que j'ai bloquées et messages masqués par la
-- modération retirés de la liste.
create or replace function public.list_messages(p_conversation_id uuid, p_before timestamptz default null, p_limit integer default 50)
returns table (
  id uuid, sender_id uuid, sender_name text, sender_avatar_path text,
  kind public.message_kind, body text, image_path text, created_at timestamptz, deleted_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select m.id, m.sender_id, p.display_name, p.avatar_path, m.kind, m.body,
    case when m.deleted_at is null then m.image_path end, m.created_at, m.deleted_at
  from public.messages m
  left join public.profiles p on p.id = m.sender_id
  where m.conversation_id = p_conversation_id
    and public.is_conversation_member(p_conversation_id)
    and (p_before is null or m.created_at < p_before)
    and m.hidden_at is null
    and not exists (
      select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = m.sender_id
    )
  order by m.created_at desc
  limit least(greatest(p_limit, 1), 100);
$$;

-- Pas de notification de message envoyée à quelqu'un qui a bloqué l'auteur.
create or replace function private.on_message_created()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  conv public.conversations;
  sender text;
  member record;
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id
  returning * into conv;
  if new.kind = 'system' then
    return null;
  end if;
  select display_name into sender from public.profiles where id = new.sender_id;
  for member in
    select cm.user_id from public.conversation_members cm
    where cm.conversation_id = new.conversation_id and cm.user_id <> new.sender_id and not cm.muted
      and not exists (
        select 1 from public.user_blocks b where b.blocker_id = cm.user_id and b.blocked_id = new.sender_id
      )
  loop
    if not exists (
      select 1 from public.notifications n
      where n.user_id = member.user_id and n.type = 'chat_message' and n.read_at is null
        and n.data->>'conversationId' = new.conversation_id::text
        and n.created_at > now() - interval '10 minutes'
    ) then
      perform private.notify(member.user_id, 'chat_message', sender || ' · ' || conv.title,
        case when new.kind = 'image' then 'Photo' else left(new.body, 140) end,
        jsonb_build_object('conversationId', new.conversation_id));
    end if;
  end loop;
  return null;
end;
$$;

-- Garde-fous à l'insertion (couvrent toutes les fonctions existantes, y compris
-- les invitations par lien) :
--  - demande d'ami entre personnes bloquées : refusée ;
--  - invitations à un groupe / une sortie et destinataires d'un partage : la
--    personne concernée est simplement ignorée (un partage ou une invitation
--    « tout le groupe » n'échoue pas à cause d'un seul blocage).
create or replace function private.enforce_blocks()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  a uuid;
  b uuid;
begin
  if tg_table_name = 'friendships' then
    if public.is_blocked_between(new.user_a, new.user_b) then
      raise exception 'blocked' using errcode = '42501';
    end if;
    return new;
  elsif tg_table_name = 'group_invitations' then
    a := new.inviter_id; b := new.invitee_id;
  elsif tg_table_name = 'event_invitations' then
    select organizer_id into a from public.events where id = new.event_id; b := new.invitee_id;
  elsif tg_table_name = 'location_share_recipients' then
    select owner_id into a from public.location_shares where id = new.share_id; b := new.recipient_id;
  end if;
  if a is not null and public.is_blocked_between(a, b) then
    return null;
  end if;
  return new;
end;
$$;

create trigger friendships_enforce_blocks
  before insert or update on public.friendships
  for each row execute function private.enforce_blocks();
create trigger group_invitations_enforce_blocks
  before insert on public.group_invitations
  for each row execute function private.enforce_blocks();
create trigger event_invitations_enforce_blocks
  before insert on public.event_invitations
  for each row execute function private.enforce_blocks();
create trigger location_share_recipients_enforce_blocks
  before insert on public.location_share_recipients
  for each row execute function private.enforce_blocks();

revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
