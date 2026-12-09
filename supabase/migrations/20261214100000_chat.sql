-- =============================================================================
-- Phase 6 : conversations des sorties.
--
--  - Une conversation est créée automatiquement pour chaque sortie ; l'organisateur
--    et chaque invité en deviennent membres (triggers).
--  - Seuls les membres lisent et écrivent (RLS, appliquée aussi par Realtime).
--  - Les réponses aux invitations et l'annulation apparaissent comme messages
--    système. La conversation reste accessible après la sortie ; elle disparaît
--    avec la sortie (suppression volontaire par l'organisateur).
--  - Suppression d'un compte : ses messages sont supprimés (droit à l'effacement).
-- =============================================================================

create type public.conversation_type as enum ('event', 'group', 'direct');
create type public.message_kind as enum ('text', 'image', 'system');

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  type public.conversation_type not null,
  event_id uuid unique references public.events (id) on delete cascade,
  title text not null constraint conversations_title_length check (char_length(title) between 1 and 100),
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  constraint conversations_event_type check ((type = 'event') = (event_id is not null))
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  muted boolean not null default false,
  primary key (conversation_id, user_id)
);

create index conversation_members_user_idx on public.conversation_members (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete cascade,
  kind public.message_kind not null default 'text',
  body text constraint messages_body_length check (char_length(body) <= 4000),
  image_path text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint messages_text_body check (kind <> 'text' or deleted_at is not null or coalesce(char_length(btrim(body)), 0) > 0),
  constraint messages_image_path check (kind <> 'image' or deleted_at is not null or image_path is not null),
  constraint messages_image_folder check (
    image_path is null or split_part(image_path, '/', 1) = conversation_id::text
  ),
  constraint messages_sender check (kind = 'system' or sender_id is not null)
);

create index messages_conversation_idx on public.messages (conversation_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Droits.
-- -----------------------------------------------------------------------------
create or replace function public.is_conversation_member(p_conversation_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members m
    where m.conversation_id = p_conversation_id and m.user_id = (select auth.uid())
  );
$$;

grant execute on function public.is_conversation_member(uuid) to authenticated;

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

revoke all on public.conversations, public.conversation_members, public.messages from anon, authenticated;
grant select on public.conversations, public.conversation_members, public.messages to authenticated;
grant update (last_read_at, muted) on public.conversation_members to authenticated;

create policy "conversations: membres"
  on public.conversations for select to authenticated
  using (public.is_conversation_member(id));

create policy "conversation_members: membres de la conversation"
  on public.conversation_members for select to authenticated
  using (public.is_conversation_member(conversation_id));

create policy "conversation_members: ses propres réglages"
  on public.conversation_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Politique aussi appliquée par Supabase Realtime aux abonnés.
create policy "messages: membres de la conversation"
  on public.messages for select to authenticated
  using (public.is_conversation_member(conversation_id));

alter publication supabase_realtime add table public.messages;

-- -----------------------------------------------------------------------------
-- Messages : fonctions.
-- -----------------------------------------------------------------------------
create or replace function public.send_message(p_conversation_id uuid, p_body text default null, p_image_path text default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  new_id uuid;
begin
  if not public.is_conversation_member(p_conversation_id) then
    raise exception 'not a member of this conversation' using errcode = '42501';
  end if;
  if nullif(btrim(p_body), '') is null and p_image_path is null then
    raise exception 'empty message' using errcode = '23514';
  end if;
  insert into public.messages (conversation_id, sender_id, kind, body, image_path)
  values (
    p_conversation_id, auth.uid(),
    case when p_image_path is not null then 'image'::public.message_kind else 'text' end,
    nullif(btrim(p_body), ''), p_image_path
  )
  returning id into new_id;
  return new_id;
end;
$$;

-- Suppression par son auteur : le message reste (« Message supprimé ») sans contenu.
create or replace function public.delete_message(p_message_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.messages set deleted_at = now(), body = null
  where id = p_message_id and sender_id = auth.uid() and kind <> 'system' and deleted_at is null;
  if not found then
    raise exception 'message not found' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  update public.conversation_members set last_read_at = now()
  where conversation_id = p_conversation_id and user_id = auth.uid();
$$;

-- Messages d'une conversation (plus récents d'abord), avec l'identité de
-- l'auteur même si son profil est privé (il est membre de la conversation).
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
  order by m.created_at desc
  limit least(greatest(p_limit, 1), 100);
$$;

create or replace function public.list_my_conversations()
returns table (
  id uuid, type public.conversation_type, title text, event_id uuid,
  event_starts_at timestamptz, event_cancelled boolean,
  last_message_at timestamptz, last_message_kind public.message_kind, last_message_body text,
  last_sender_name text, unread_count integer, muted boolean, member_count integer
)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.type, c.title, c.event_id, e.starts_at, e.status = 'cancelled',
    c.last_message_at, lm.kind, case when lm.deleted_at is null then lm.body end, lp.display_name,
    (select count(*)::int from public.messages m
       where m.conversation_id = c.id and m.created_at > me.last_read_at
         and m.sender_id is distinct from auth.uid() and m.deleted_at is null and m.kind <> 'system'),
    me.muted,
    (select count(*)::int from public.conversation_members cm where cm.conversation_id = c.id)
  from public.conversation_members me
  join public.conversations c on c.id = me.conversation_id
  left join public.events e on e.id = c.event_id
  left join lateral (
    select m.kind, m.body, m.sender_id, m.deleted_at from public.messages m
    where m.conversation_id = c.id order by m.created_at desc limit 1
  ) lm on true
  left join public.profiles lp on lp.id = lm.sender_id
  where me.user_id = auth.uid()
  order by coalesce(c.last_message_at, c.created_at) desc;
$$;

-- Membres d'une conversation, avec leur réponse à la sortie.
create or replace function public.list_conversation_members(p_conversation_id uuid)
returns table (user_id uuid, username text, display_name text, avatar_path text, event_status text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.username::text, p.display_name, p.avatar_path,
    case when e.organizer_id = p.id then 'organizer'
         else (select i.status::text from public.event_invitations i where i.event_id = e.id and i.invitee_id = p.id) end
  from public.conversation_members cm
  join public.conversations c on c.id = cm.conversation_id
  join public.profiles p on p.id = cm.user_id
  left join public.events e on e.id = c.event_id
  where cm.conversation_id = p_conversation_id and public.is_conversation_member(p_conversation_id)
  order by p.display_name;
$$;

grant execute on function public.send_message(uuid, text, text) to authenticated;
grant execute on function public.delete_message(uuid) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.list_messages(uuid, timestamptz, integer) to authenticated;
grant execute on function public.list_my_conversations() to authenticated;
grant execute on function public.list_conversation_members(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Automatismes.
-- -----------------------------------------------------------------------------
create or replace function private.system_message(p_conversation_id uuid, p_body text)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.messages (conversation_id, kind, body) values (p_conversation_id, 'system', left(p_body, 4000));
$$;

-- Nouvelle sortie → conversation + organisateur membre.
create or replace function private.on_event_created()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  cid uuid;
begin
  insert into public.conversations (type, event_id, title) values ('event', new.id, left(new.title, 100))
  returning id into cid;
  insert into public.conversation_members (conversation_id, user_id) values (cid, new.organizer_id);
  perform private.system_message(cid, 'Conversation de la sortie « ' || new.title || ' » créée.');
  return null;
end;
$$;

create trigger events_create_conversation
  after insert on public.events
  for each row execute function private.on_event_created();

-- Invité → membre de la conversation.
create or replace function private.on_event_invitee_added()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.conversation_members (conversation_id, user_id)
  select c.id, new.invitee_id from public.conversations c where c.event_id = new.event_id
  on conflict do nothing;
  return null;
end;
$$;

create trigger event_invitations_add_member
  after insert on public.event_invitations
  for each row execute function private.on_event_invitee_added();

-- Réponses et changements de la sortie visibles dans la conversation.
create or replace function private.on_event_chat_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  cid uuid;
  person text;
begin
  if tg_table_name = 'event_invitations' then
    if new.status is distinct from old.status and new.status <> 'pending' then
      select c.id into cid from public.conversations c where c.event_id = new.event_id;
      select display_name into person from public.profiles where id = new.invitee_id;
      perform private.system_message(cid, person || case new.status
        when 'accepted' then ' participe à la sortie.'
        when 'declined' then ' ne participe pas.'
        else ' participera peut-être.' end);
    end if;
  else
    select c.id into cid from public.conversations c where c.event_id = new.id;
    if new.title is distinct from old.title then
      update public.conversations set title = left(new.title, 100) where id = cid;
    end if;
    if old.status = 'scheduled' and new.status = 'cancelled' then
      perform private.system_message(cid, 'La sortie a été annulée.');
    elsif new.starts_at is distinct from old.starts_at then
      perform private.system_message(cid, 'L’horaire de la sortie a changé.');
    elsif new.place_name is distinct from old.place_name or new.address is distinct from old.address then
      perform private.system_message(cid, 'Le lieu de la sortie a changé.');
    end if;
  end if;
  return null;
end;
$$;

create trigger event_invitations_chat_update
  after update of status on public.event_invitations
  for each row execute function private.on_event_chat_update();

create trigger events_chat_update
  after update on public.events
  for each row execute function private.on_event_chat_update();

-- Nouveau message → date du dernier message + notification aux autres membres
-- (sauf sourdine ; une seule notification non lue par conversation à la fois).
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

create trigger messages_after_insert
  after insert on public.messages
  for each row execute function private.on_message_created();

-- Conversations pour les sorties déjà existantes.
insert into public.conversations (type, event_id, title)
select 'event', e.id, left(e.title, 100) from public.events e
on conflict (event_id) do nothing;

insert into public.conversation_members (conversation_id, user_id)
select c.id, e.organizer_id from public.conversations c join public.events e on e.id = c.event_id
union
select c.id, i.invitee_id from public.conversations c join public.event_invitations i on i.event_id = c.event_id
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Images du chat : bucket PRIVÉ, « <conversation_id>/<sender_id>/<fichier> ».
-- Lecture réservée aux membres (URL signées), écriture dans son sous-dossier.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-images', 'chat-images', false, 5 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create or replace function public.can_access_chat_folder(p_folder text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_folder ~ '^[0-9a-f-]{36}$' and public.is_conversation_member(p_folder::uuid);
$$;
grant execute on function public.can_access_chat_folder(text) to authenticated;

create policy "chat-images: lecture par les membres"
  on storage.objects for select to authenticated
  using (bucket_id = 'chat-images' and public.can_access_chat_folder((storage.foldername(name))[1]));

create policy "chat-images: envoi par les membres dans leur dossier"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'chat-images'
    and public.can_access_chat_folder((storage.foldername(name))[1])
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

create policy "chat-images: suppression de ses images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'chat-images' and (storage.foldername(name))[2] = (select auth.uid())::text);

revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
