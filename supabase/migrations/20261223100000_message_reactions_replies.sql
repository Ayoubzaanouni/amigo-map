-- =============================================================================
-- Chat : réactions emoji et réponses à un message.
--
--  - Une réaction par personne et par message (choisir le même emoji la retire,
--    un autre la remplace). Visible des seuls membres de la conversation.
--  - Une réponse cite un message de la même conversation. Si le message cité est
--    supprimé, masqué par la modération ou écrit par une personne bloquée, la
--    citation apparaît « indisponible » (son contenu n'est jamais renvoyé).
--  - Supprimer un message retire aussi ses réactions.
--  - Temps réel : réagir met à jour messages.updated_at ; les abonnés
--    à la conversation (déjà filtrés par la RLS) reçoivent ce changement. Les
--    réactions ne sont pas publiées directement (les suppressions Realtime ne
--    passent pas par la RLS).
-- =============================================================================

alter table public.messages
  add column reply_to_id uuid references public.messages (id) on delete set null,
  add column updated_at timestamptz;

-- Dernière modification (suppression, masquage, réaction…) : convention commune.
create trigger messages_set_updated_at
  before update on public.messages
  for each row execute function public.set_updated_at();

create table public.message_reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null constraint message_reactions_emoji check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

create index message_reactions_user_idx on public.message_reactions (user_id);

alter table public.message_reactions enable row level security;
revoke all on public.message_reactions from anon, authenticated;
grant select on public.message_reactions to authenticated;

create policy "message_reactions: membres de la conversation"
  on public.message_reactions for select to authenticated
  using (exists (
    select 1 from public.messages m
    where m.id = message_id and public.is_conversation_member(m.conversation_id)
  ));

-- -----------------------------------------------------------------------------
-- Réagir (ou retirer sa réaction).
-- Renvoie l'emoji retenu, ou null si la réaction a été retirée.
-- -----------------------------------------------------------------------------
create or replace function public.toggle_message_reaction(p_message_id uuid, p_emoji text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  msg public.messages;
  current_emoji text;
  emoji text := btrim(p_emoji);
begin
  select * into msg from public.messages where id = p_message_id;
  if msg.id is null or not public.is_conversation_member(msg.conversation_id) then
    raise exception 'message not found' using errcode = 'P0002';
  end if;
  if msg.kind = 'system' or msg.deleted_at is not null or msg.hidden_at is not null then
    raise exception 'cannot react to this message' using errcode = '22023';
  end if;
  if emoji is null or char_length(emoji) not between 1 and 16 then
    raise exception 'invalid emoji' using errcode = '22023';
  end if;

  select r.emoji into current_emoji
  from public.message_reactions r where r.message_id = p_message_id and r.user_id = auth.uid();

  update public.messages set updated_at = now() where id = p_message_id;

  if current_emoji = emoji then
    delete from public.message_reactions where message_id = p_message_id and user_id = auth.uid();
    return null;
  end if;

  insert into public.message_reactions (message_id, user_id, emoji)
  values (p_message_id, auth.uid(), emoji)
  on conflict (message_id, user_id) do update set emoji = excluded.emoji, created_at = now();
  return emoji;
end;
$$;

-- -----------------------------------------------------------------------------
-- Envoi : réponse facultative à un message de la même conversation.
-- -----------------------------------------------------------------------------
drop function public.send_message(uuid, text, text);

create or replace function public.send_message(
  p_conversation_id uuid,
  p_body text default null,
  p_image_path text default null,
  p_reply_to uuid default null
)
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
  if p_reply_to is not null and not exists (
    select 1 from public.messages m
    where m.id = p_reply_to and m.conversation_id = p_conversation_id and m.kind <> 'system'
  ) then
    raise exception 'reply target not in this conversation' using errcode = '22023';
  end if;
  insert into public.messages (conversation_id, sender_id, kind, body, image_path, reply_to_id)
  values (
    p_conversation_id, auth.uid(),
    case when p_image_path is not null then 'image'::public.message_kind else 'text' end,
    nullif(btrim(p_body), ''), p_image_path, p_reply_to
  )
  returning id into new_id;
  return new_id;
end;
$$;

-- Suppression par son auteur : contenu et réactions retirés.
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
  delete from public.message_reactions where message_id = p_message_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Liste des messages : citation et réactions agrégées.
-- reactions = [{ "emoji": "👍", "count": 2, "mine": true }, …]
-- -----------------------------------------------------------------------------
drop function public.list_messages(uuid, timestamptz, integer);

create or replace function public.list_messages(p_conversation_id uuid, p_before timestamptz default null, p_limit integer default 50)
returns table (
  id uuid, sender_id uuid, sender_name text, sender_avatar_path text,
  kind public.message_kind, body text, image_path text, created_at timestamptz, deleted_at timestamptz,
  reply_to_id uuid, reply_sender_name text, reply_kind public.message_kind, reply_body text,
  reactions jsonb
)
language sql stable security definer set search_path = ''
as $$
  select m.id, m.sender_id, p.display_name, p.avatar_path, m.kind, m.body,
    case when m.deleted_at is null then m.image_path end, m.created_at, m.deleted_at,
    m.reply_to_id,
    case when q.visible then qp.display_name end,
    case when q.visible then q.kind end,
    case when q.visible then q.body end,
    coalesce((
      select jsonb_agg(jsonb_build_object('emoji', r.emoji, 'count', r.n, 'mine', r.mine) order by r.n desc, r.first_at)
      from (
        select mr.emoji, count(*)::int as n, bool_or(mr.user_id = auth.uid()) as mine, min(mr.created_at) as first_at
        from public.message_reactions mr
        where mr.message_id = m.id
          and not exists (
            select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = mr.user_id
          )
        group by mr.emoji
      ) r
    ), '[]'::jsonb)
  from public.messages m
  left join public.profiles p on p.id = m.sender_id
  left join lateral (
    select qm.kind, qm.body, qm.sender_id,
      (qm.deleted_at is null and qm.hidden_at is null and not exists (
        select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = qm.sender_id
      )) as visible
    from public.messages qm where qm.id = m.reply_to_id
  ) q on true
  left join public.profiles qp on qp.id = q.sender_id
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

grant execute on function public.toggle_message_reaction(uuid, text) to authenticated;
grant execute on function public.send_message(uuid, text, text, uuid) to authenticated;
grant execute on function public.delete_message(uuid) to authenticated;
grant execute on function public.list_messages(uuid, timestamptz, integer) to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
