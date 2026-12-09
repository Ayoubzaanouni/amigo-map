-- =============================================================================
-- Invitations par lien et QR code : devenir ami, rejoindre un groupe, rejoindre
-- une sortie.
--
--  - Le lien contient un jeton aléatoire (128 bits) : impossible à deviner.
--  - Créer un lien : soi-même (ami), administrateurs (groupe), organisateur
--    (sortie). Le lien actif existant est réutilisé ; validité 7 jours ;
--    révocable à tout moment.
--  - Ouvrir un lien affiche un APERÇU (aucun effet) ; l'utilisateur doit
--    ensuite accepter explicitement.
--  - Accepter un lien de groupe = rejoindre le groupe. Cela ne donne JAMAIS
--    accès à la localisation (autorisations explicites inchangées).
-- =============================================================================

create type public.invite_kind as enum ('friend', 'group', 'event');

create table public.invite_links (
  token text primary key,
  kind public.invite_kind not null,
  created_by uuid not null references public.profiles (id) on delete cascade,
  group_id uuid references public.groups (id) on delete cascade,
  event_id uuid references public.events (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  revoked_at timestamptz,
  use_count integer not null default 0,
  constraint invite_links_target check (
    (kind = 'friend' and group_id is null and event_id is null)
    or (kind = 'group' and group_id is not null and event_id is null)
    or (kind = 'event' and event_id is not null and group_id is null)
  )
);

create index invite_links_creator_idx on public.invite_links (created_by);

-- Aucun accès direct : tout passe par les fonctions ci-dessous.
alter table public.invite_links enable row level security;
revoke all on public.invite_links from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Création (ou réutilisation du lien encore valide au moins 1 jour).
-- -----------------------------------------------------------------------------
create or replace function public.create_invite_link(p_kind public.invite_kind, p_target_id uuid default null)
returns table (token text, expires_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_token text;
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_kind = 'friend' and p_target_id is not null then
    raise exception 'friend links have no target' using errcode = '22023';
  end if;
  if p_kind = 'group' and (p_target_id is null or not public.is_group_admin(p_target_id)) then
    raise exception 'only group admins can create invite links' using errcode = '42501';
  end if;
  if p_kind = 'event' and (
    p_target_id is null or not public.is_event_organizer(p_target_id)
    or not exists (select 1 from public.events e where e.id = p_target_id and e.status = 'scheduled')
  ) then
    raise exception 'only the organizer of a scheduled event can create invite links' using errcode = '42501';
  end if;

  return query
  select l.token, l.expires_at from public.invite_links l
  where l.created_by = me and l.kind = p_kind and l.revoked_at is null
    and l.expires_at > now() + interval '1 day'
    and l.group_id is not distinct from case when p_kind = 'group' then p_target_id end
    and l.event_id is not distinct from case when p_kind = 'event' then p_target_id end
  order by l.created_at desc
  limit 1;
  if found then
    return;
  end if;

  -- Jeton base64url de 22 caractères (128 bits aléatoires).
  new_token := rtrim(translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/', '-_'), '=');
  insert into public.invite_links (token, kind, created_by, group_id, event_id)
  values (
    new_token, p_kind, me,
    case when p_kind = 'group' then p_target_id end,
    case when p_kind = 'event' then p_target_id end
  );
  return query select l.token, l.expires_at from public.invite_links l where l.token = new_token;
end;
$$;

create or replace function public.revoke_invite_link(p_token text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.invite_links set revoked_at = now()
  where token = p_token and created_by = auth.uid() and revoked_at is null;
  if not found then
    raise exception 'invite link not found' using errcode = 'P0002';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Aperçu (aucun effet) : ce que l'on s'apprête à rejoindre.
-- status : valid | expired | revoked | own | already
-- -----------------------------------------------------------------------------
create or replace function public.get_invite(p_token text)
returns table (
  kind public.invite_kind, status text,
  inviter_id uuid, inviter_name text, inviter_avatar_path text,
  group_id uuid, group_name text, group_color text, group_avatar_path text, group_member_count integer,
  event_id uuid, event_title text, event_starts_at timestamptz, event_place text
)
language sql stable security definer set search_path = ''
as $$
  select l.kind,
    case
      when l.revoked_at is not null then 'revoked'
      when l.expires_at <= now() then 'expired'
      when l.kind = 'event' and (e.id is null or e.status <> 'scheduled'
        or coalesce(e.ends_at, e.starts_at + interval '3 hours') < now()) then 'expired'
      when l.created_by = auth.uid() then 'own'
      when l.kind = 'friend' and public.are_friends(auth.uid(), l.created_by) then 'already'
      when l.kind = 'group' and exists (
        select 1 from public.group_members gm where gm.group_id = l.group_id and gm.user_id = auth.uid()) then 'already'
      when l.kind = 'event' and public.is_event_participant(l.event_id) then 'already'
      else 'valid'
    end,
    p.id, p.display_name, p.avatar_path,
    g.id, g.name, g.color, g.avatar_path,
    (select count(*)::int from public.group_members gm where gm.group_id = g.id),
    e.id, e.title, e.starts_at, coalesce(e.place_name, e.address)
  from public.invite_links l
  join public.profiles p on p.id = l.created_by
  left join public.groups g on g.id = l.group_id
  left join public.events e on e.id = l.event_id
  where l.token = p_token and auth.uid() is not null;
$$;

-- -----------------------------------------------------------------------------
-- Acceptation explicite.
-- -----------------------------------------------------------------------------
create or replace function public.accept_invite(p_token text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  link public.invite_links;
  person text;
begin
  select * into link from public.invite_links where token = p_token for update;
  if not found or link.revoked_at is not null or link.expires_at <= now() then
    raise exception 'invite link invalid or expired' using errcode = 'P0002';
  end if;
  if link.created_by = me then
    raise exception 'cannot accept your own invite' using errcode = '22023';
  end if;
  select display_name into person from public.profiles where id = me;

  if link.kind = 'friend' then
    insert into public.friendships (user_a, user_b, requested_by, status, responded_at)
    values (least(me, link.created_by), greatest(me, link.created_by), link.created_by, 'accepted', now())
    on conflict (user_a, user_b) do update set status = 'accepted', responded_at = now();

  elsif link.kind = 'group' then
    if not exists (select 1 from public.groups where id = link.group_id) then
      raise exception 'group not found' using errcode = 'P0002';
    end if;
    insert into public.group_members (group_id, user_id, role)
    values (link.group_id, me, 'member')
    on conflict do nothing;
    -- Une éventuelle invitation nominative en attente devient sans objet.
    update public.group_invitations set status = 'accepted', responded_at = now()
    where group_id = link.group_id and invitee_id = me and status = 'pending';
    perform private.notify(link.created_by, 'group_invitation_accepted', 'Nouveau membre',
      person || ' a rejoint « ' || (select name from public.groups where id = link.group_id) || ' » via votre lien',
      jsonb_build_object('groupId', link.group_id));

  else
    if not exists (
      select 1 from public.events e
      where e.id = link.event_id and e.status = 'scheduled'
        and coalesce(e.ends_at, e.starts_at + interval '3 hours') >= now()
    ) then
      raise exception 'event is no longer open' using errcode = 'P0002';
    end if;
    -- Devient invité (réponse à donner ensuite) et membre de la conversation.
    insert into public.event_invitations (event_id, invitee_id)
    values (link.event_id, me)
    on conflict do nothing;
  end if;

  update public.invite_links set use_count = use_count + 1 where token = p_token;
  return jsonb_build_object(
    'kind', link.kind, 'userId', link.created_by, 'groupId', link.group_id, 'eventId', link.event_id
  );
end;
$$;

create or replace function public.list_my_invite_links()
returns table (token text, kind public.invite_kind, group_id uuid, event_id uuid, created_at timestamptz,
               expires_at timestamptz, revoked_at timestamptz, use_count integer)
language sql stable security definer set search_path = ''
as $$
  select token, kind, group_id, event_id, created_at, expires_at, revoked_at, use_count
  from public.invite_links where created_by = auth.uid()
  order by created_at desc;
$$;

grant execute on function public.create_invite_link(public.invite_kind, uuid) to authenticated;
grant execute on function public.revoke_invite_link(text) to authenticated;
grant execute on function public.get_invite(text) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.list_my_invite_links() to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
