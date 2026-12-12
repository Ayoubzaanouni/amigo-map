-- =============================================================================
-- Messages privés et discussion de groupe.
--
--  - Discussion privée entre deux personnes reliées (amis ou co-membres d'un
--    groupe), créée à la demande ; une seule par paire (direct_key).
--    Aucun message ne peut être envoyé entre personnes qui se sont bloquées.
--  - Discussion de groupe, créée à la demande par un membre : tous les
--    membres actuels et futurs y sont ajoutés, ceux qui partent en sont
--    retirés ; elle porte le nom du groupe.
-- =============================================================================

alter table public.conversations
  add column group_id uuid unique references public.groups (id) on delete cascade,
  add column direct_key text unique,
  add constraint conversations_group_type check ((type = 'group') = (group_id is not null)),
  add constraint conversations_direct_type check ((type = 'direct') = (direct_key is not null));

-- -----------------------------------------------------------------------------
-- Création à la demande.
-- -----------------------------------------------------------------------------
create or replace function public.get_or_create_group_conversation(p_group_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  conv uuid;
  person text;
begin
  if not public.is_group_member(p_group_id) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;
  select id into conv from public.conversations where group_id = p_group_id;
  if conv is not null then
    return conv;
  end if;
  insert into public.conversations (type, group_id, title)
  select 'group', g.id, g.name from public.groups g where g.id = p_group_id
  on conflict (group_id) do nothing
  returning id into conv;
  if conv is null then
    select id into conv from public.conversations where group_id = p_group_id;
    return conv;
  end if;
  insert into public.conversation_members (conversation_id, user_id)
  select conv, gm.user_id from public.group_members gm where gm.group_id = p_group_id
  on conflict do nothing;
  select display_name into person from public.profiles where id = auth.uid();
  perform private.system_message(conv, person || ' a ouvert la discussion du groupe.');
  return conv;
end;
$$;

create or replace function public.get_or_create_direct_conversation(p_user_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  key text;
  conv uuid;
begin
  if me is null or p_user_id = me or not public.are_connected(me, p_user_id)
     or public.is_blocked_between(me, p_user_id) then
    raise exception 'you can only message your friends or group members' using errcode = '42501';
  end if;
  key := least(me, p_user_id)::text || ':' || greatest(me, p_user_id)::text;
  select id into conv from public.conversations where direct_key = key;
  if conv is null then
    insert into public.conversations (type, direct_key, title)
    values ('direct', key, 'Discussion privée')
    on conflict (direct_key) do nothing
    returning id into conv;
    if conv is null then
      select id into conv from public.conversations where direct_key = key;
    end if;
  end if;
  -- Ré-ajoute les deux personnes si l'une avait été retirée.
  insert into public.conversation_members (conversation_id, user_id)
  values (conv, me), (conv, p_user_id)
  on conflict do nothing;
  return conv;
end;
$$;

-- -----------------------------------------------------------------------------
-- Synchronisation avec les groupes.
-- -----------------------------------------------------------------------------
create or replace function private.on_group_member_added()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.conversation_members (conversation_id, user_id)
  select c.id, new.user_id from public.conversations c where c.group_id = new.group_id
  on conflict do nothing;
  return null;
end;
$$;

create trigger group_members_add_to_chat
  after insert on public.group_members
  for each row execute function private.on_group_member_added();

create or replace function private.on_group_member_removed()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.conversation_members cm
  using public.conversations c
  where c.group_id = old.group_id and cm.conversation_id = c.id and cm.user_id = old.user_id;
  return null;
end;
$$;

create trigger group_members_remove_from_chat
  after delete on public.group_members
  for each row execute function private.on_group_member_removed();

create or replace function private.on_group_renamed()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.name is distinct from old.name then
    update public.conversations set title = left(new.name, 100) where group_id = new.id;
  end if;
  return null;
end;
$$;

create trigger groups_rename_chat
  after update of name on public.groups
  for each row execute function private.on_group_renamed();

-- -----------------------------------------------------------------------------
-- Envoi : refusé dans une discussion privée en cas de blocage.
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
  if exists (
    select 1 from public.conversations c
    join public.conversation_members cm on cm.conversation_id = c.id and cm.user_id <> auth.uid()
    where c.id = p_conversation_id and c.type = 'direct' and public.is_blocked_between(auth.uid(), cm.user_id)
  ) then
    raise exception 'blocked' using errcode = '42501';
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

-- Notification : « Alice » pour un message privé, « Alice · Titre » sinon.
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
      perform private.notify(member.user_id, 'chat_message',
        case when conv.type = 'direct' then sender else sender || ' · ' || conv.title end,
        case when new.kind = 'image' then 'Photo' else left(new.body, 140) end,
        jsonb_build_object('conversationId', new.conversation_id));
    end if;
  end loop;
  return null;
end;
$$;

-- -----------------------------------------------------------------------------
-- Liste : titre et avatar de l'autre personne pour une discussion privée,
-- image du groupe pour une discussion de groupe.
-- -----------------------------------------------------------------------------
drop function public.list_my_conversations();

create or replace function public.list_my_conversations()
returns table (
  id uuid, type public.conversation_type, title text, event_id uuid,
  event_starts_at timestamptz, event_cancelled boolean,
  last_message_at timestamptz, last_message_kind public.message_kind, last_message_body text,
  last_sender_name text, unread_count integer, muted boolean, member_count integer,
  group_id uuid, peer_user_id uuid, avatar_bucket text, avatar_path text, group_color text
)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.type,
    case when c.type = 'direct' then coalesce(peer.display_name, 'Utilisateur supprimé') else c.title end,
    c.event_id, e.starts_at, e.status = 'cancelled',
    c.last_message_at, lm.kind, case when lm.deleted_at is null then lm.body end, lp.display_name,
    (select count(*)::int from public.messages m
       where m.conversation_id = c.id and m.created_at > me.last_read_at
         and m.sender_id is distinct from auth.uid() and m.deleted_at is null and m.kind <> 'system'),
    me.muted,
    (select count(*)::int from public.conversation_members cm where cm.conversation_id = c.id),
    c.group_id, peer.id,
    case when c.type = 'direct' then 'avatars' when c.type = 'group' then 'group-images' end,
    case when c.type = 'direct' then peer.avatar_path when c.type = 'group' then g.avatar_path end,
    g.color
  from public.conversation_members me
  join public.conversations c on c.id = me.conversation_id
  left join public.events e on e.id = c.event_id
  left join public.groups g on g.id = c.group_id
  left join lateral (
    select p.id, p.display_name, p.avatar_path
    from public.conversation_members o join public.profiles p on p.id = o.user_id
    where c.type = 'direct' and o.conversation_id = c.id and o.user_id <> auth.uid()
    limit 1
  ) peer on true
  left join lateral (
    select m.kind, m.body, m.sender_id, m.deleted_at from public.messages m
    where m.conversation_id = c.id order by m.created_at desc limit 1
  ) lm on true
  left join public.profiles lp on lp.id = lm.sender_id
  where me.user_id = auth.uid()
  order by coalesce(c.last_message_at, c.created_at) desc;
$$;

grant execute on function public.get_or_create_group_conversation(uuid) to authenticated;
grant execute on function public.get_or_create_direct_conversation(uuid) to authenticated;
grant execute on function public.list_my_conversations() to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
