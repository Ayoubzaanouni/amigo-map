-- =============================================================================
-- Chat : sondages.
--
--  - Un sondage est un message (kind = 'poll', body = la question) de
--    n'importe quelle conversation : sortie, groupe ou discussion privée.
--  - 2 à 10 options, choix unique ou multiple. Les membres voient le nombre de
--    voix et qui a voté pour quoi (comme dans une discussion de groupe).
--  - Seul l'auteur clôt son sondage ; supprimer le message retire le sondage
--    de l'affichage.
--  - Temps réel : voter ou clore met à jour messages.updated_at (publication
--    des messages déjà filtrée par la RLS).
-- =============================================================================

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null unique references public.messages (id) on delete cascade,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  question text not null constraint polls_question_length check (char_length(btrim(question)) between 1 and 200),
  allow_multiple boolean not null default false,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

create index polls_conversation_idx on public.polls (conversation_id);

create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls (id) on delete cascade,
  position smallint not null,
  label text not null constraint poll_options_label_length check (char_length(btrim(label)) between 1 and 100),
  unique (poll_id, position)
);

create table public.poll_votes (
  option_id uuid not null references public.poll_options (id) on delete cascade,
  poll_id uuid not null references public.polls (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (option_id, user_id)
);

create index poll_votes_poll_user_idx on public.poll_votes (poll_id, user_id);
create index poll_votes_user_idx on public.poll_votes (user_id);

alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;
revoke all on public.polls, public.poll_options, public.poll_votes from anon, authenticated;
grant select on public.polls, public.poll_options, public.poll_votes to authenticated;

create policy "polls: membres de la conversation"
  on public.polls for select to authenticated
  using (public.is_conversation_member(conversation_id));

create policy "poll_options: membres de la conversation"
  on public.poll_options for select to authenticated
  using (exists (
    select 1 from public.polls p where p.id = poll_id and public.is_conversation_member(p.conversation_id)
  ));

create policy "poll_votes: membres de la conversation"
  on public.poll_votes for select to authenticated
  using (exists (
    select 1 from public.polls p where p.id = poll_id and public.is_conversation_member(p.conversation_id)
  ));

-- -----------------------------------------------------------------------------
-- Créer un sondage. Renvoie l'id du message.
-- -----------------------------------------------------------------------------
create or replace function public.create_poll(
  p_conversation_id uuid,
  p_question text,
  p_options text[],
  p_allow_multiple boolean default false
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  question text := btrim(p_question);
  labels text[];
  new_message uuid;
  new_poll uuid;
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
  if question is null or char_length(question) not between 1 and 200 then
    raise exception 'invalid question' using errcode = '22023';
  end if;

  -- Options non vides, sans doublon (insensible à la casse), ordre conservé.
  select array_agg(label order by first_pos) into labels
  from (
    select min(btrim(o)) as label, min(ord) as first_pos
    from unnest(p_options) with ordinality as t(o, ord)
    where nullif(btrim(o), '') is not null
    group by lower(btrim(o))
  ) d;
  if coalesce(array_length(labels, 1), 0) not between 2 and 10 then
    raise exception 'a poll needs 2 to 10 distinct options' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(labels) l where char_length(l) > 100) then
    raise exception 'option too long' using errcode = '22023';
  end if;

  insert into public.messages (conversation_id, sender_id, kind, body)
  values (p_conversation_id, auth.uid(), 'poll', question)
  returning id into new_message;

  insert into public.polls (message_id, conversation_id, created_by, question, allow_multiple)
  values (new_message, p_conversation_id, auth.uid(), question, coalesce(p_allow_multiple, false))
  returning id into new_poll;

  insert into public.poll_options (poll_id, position, label)
  select new_poll, (ord - 1)::smallint, l from unnest(labels) with ordinality as t(l, ord);

  return new_message;
end;
$$;

-- -----------------------------------------------------------------------------
-- Voter : remplace ses votes par la sélection donnée (vide = retirer son vote).
-- -----------------------------------------------------------------------------
create or replace function public.vote_poll(p_poll_id uuid, p_option_ids uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  poll public.polls;
  wanted uuid[] := coalesce((select array_agg(distinct x) from unnest(p_option_ids) x where x is not null), '{}');
begin
  select * into poll from public.polls where id = p_poll_id;
  if poll.id is null or not public.is_conversation_member(poll.conversation_id) then
    raise exception 'poll not found' using errcode = 'P0002';
  end if;
  if poll.closed_at is not null or exists (
    select 1 from public.messages m where m.id = poll.message_id and m.deleted_at is not null
  ) then
    raise exception 'poll closed' using errcode = '22023';
  end if;
  if not poll.allow_multiple and cardinality(wanted) > 1 then
    raise exception 'only one choice allowed' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(wanted) w
    where not exists (select 1 from public.poll_options o where o.id = w and o.poll_id = p_poll_id)
  ) then
    raise exception 'option not in this poll' using errcode = '22023';
  end if;

  delete from public.poll_votes where poll_id = p_poll_id and user_id = auth.uid();
  insert into public.poll_votes (option_id, poll_id, user_id)
  select w, p_poll_id, auth.uid() from unnest(wanted) w;

  update public.messages set updated_at = now() where id = poll.message_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Clore son sondage (plus de vote possible, résultats conservés).
-- -----------------------------------------------------------------------------
create or replace function public.close_poll(p_poll_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  msg uuid;
begin
  update public.polls set closed_at = now()
  where id = p_poll_id and created_by = auth.uid() and closed_at is null
  returning message_id into msg;
  if msg is null then
    raise exception 'poll not found' using errcode = 'P0002';
  end if;
  update public.messages set updated_at = now() where id = msg;
end;
$$;

-- -----------------------------------------------------------------------------
-- Liste des messages : + sondage.
-- poll = { id, question, allowMultiple, closed, mine, voterCount,
--          options: [{ id, label, votes, mine, voters: [nom, …] }] }
-- -----------------------------------------------------------------------------
drop function public.list_messages(uuid, timestamptz, integer);

create or replace function public.list_messages(p_conversation_id uuid, p_before timestamptz default null, p_limit integer default 50)
returns table (
  id uuid, sender_id uuid, sender_name text, sender_avatar_path text,
  kind public.message_kind, body text, image_path text, created_at timestamptz, deleted_at timestamptz,
  reply_to_id uuid, reply_sender_name text, reply_kind public.message_kind, reply_body text,
  reactions jsonb, poll jsonb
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
    ), '[]'::jsonb),
    (
      select jsonb_build_object(
        'id', po.id,
        'question', po.question,
        'allowMultiple', po.allow_multiple,
        'closed', po.closed_at is not null,
        'mine', po.created_by = auth.uid(),
        'voterCount', (select count(distinct v.user_id)::int from public.poll_votes v where v.poll_id = po.id),
        'options', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', o.id,
            'label', o.label,
            'votes', (select count(*)::int from public.poll_votes v where v.option_id = o.id),
            'mine', exists (select 1 from public.poll_votes v where v.option_id = o.id and v.user_id = auth.uid()),
            'voters', (
              select coalesce(jsonb_agg(vp.display_name order by v.created_at), '[]'::jsonb)
              from public.poll_votes v join public.profiles vp on vp.id = v.user_id
              where v.option_id = o.id
            )
          ) order by o.position), '[]'::jsonb)
          from public.poll_options o where o.poll_id = po.id
        )
      )
      from public.polls po
      where po.message_id = m.id and m.deleted_at is null
    )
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

-- -----------------------------------------------------------------------------
-- Notification d'un nouveau message : « Sondage : … » pour un sondage.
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
        case new.kind
          when 'image' then 'Photo'
          when 'poll' then 'Sondage : ' || left(new.body, 128)
          else left(new.body, 140)
        end,
        jsonb_build_object('conversationId', new.conversation_id));
    end if;
  end loop;
  return null;
end;
$$;

grant execute on function public.create_poll(uuid, text, text[], boolean) to authenticated;
grant execute on function public.vote_poll(uuid, uuid[]) to authenticated;
grant execute on function public.close_poll(uuid) to authenticated;
grant execute on function public.list_messages(uuid, timestamptz, integer) to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
