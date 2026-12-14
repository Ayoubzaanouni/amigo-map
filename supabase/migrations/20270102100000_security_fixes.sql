-- =============================================================================
-- Corrections issues de l'audit de sécurité.
--
--  1. Historique : les positions enregistrées pendant une bulle ne sont jamais
--     montrées aux destinataires, même après la fin de la bulle.
--  2. Liens d'invitation : un lien de groupe ne vaut que tant que son créateur
--     est administrateur (organisateur pour une sortie). Les liens d'une
--     personne retirée du groupe ou rétrogradée sont révoqués.
--  3. Message supprimé : l'image (et le sondage) disparaissent aussi de la
--     base ; delete_message renvoie le chemin de l'image pour que l'auteur
--     supprime le fichier.
--  4. Blocage : il retire aussi les alertes SOS en cours, les contacts
--     d'urgence et les check-ins reçus entre les deux personnes.
--  5. Fonctions d'aide : plus aucune n'accepte deux personnes arbitraires
--     depuis l'API (savoir qui a bloqué qui, qui partage avec qui…). Les
--     politiques RLS utilisent des variantes à un seul argument, l'autre
--     personne étant toujours l'utilisateur connecté.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Historique et bulles.
-- -----------------------------------------------------------------------------
alter table public.location_history add column in_bubble boolean not null default false;

create or replace function private.record_history_point(
  p_user_id uuid,
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m real,
  p_at timestamptz
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  last public.location_history;
  bubble boolean := public.has_active_bubble(p_user_id);
begin
  -- Position trop imprécise : elle dessinerait un faux détour.
  if p_accuracy_m is not null and p_accuracy_m > 200 then
    return;
  end if;

  select * into last from public.location_history
  where user_id = p_user_id order by arrived_at desc limit 1;

  if last.id is not null and p_at <= last.left_at then
    return;
  end if;

  -- Jamais de fusion entre un point pris pendant une bulle et un autre : la
  -- période de la bulle reste isolée (et cachée aux destinataires).
  if last.id is not null
     and last.in_bubble = bubble
     and private.distance_m(last.lat, last.lng, p_lat, p_lng) <= 100
     and p_at - last.left_at <= interval '30 minutes' then
    update public.location_history set left_at = p_at where id = last.id;
  else
    insert into public.location_history (user_id, lat, lng, accuracy_m, arrived_at, left_at, in_bubble)
    values (p_user_id, p_lat, p_lng, p_accuracy_m, p_at, p_at, bubble);
  end if;
end;
$$;

create or replace function public.list_location_history(
  p_user_id uuid,
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  id bigint, lat double precision, lng double precision, accuracy_m real,
  arrived_at timestamptz, left_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  is_owner boolean := p_user_id = me;
  since timestamptz := '-infinity';
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if not is_owner then
    if not private.can_see_trail(p_user_id, me) then
      raise exception 'trail not shared' using errcode = '42501';
    end if;
    -- Seulement depuis le début du partage en cours.
    select min(s.started_at) into since
    from public.location_shares s
    join public.location_share_recipients r on r.share_id = s.id
    where s.owner_id = p_user_id and r.recipient_id = me
      and s.stopped_at is null and (s.expires_at is null or s.expires_at > now());
  end if;

  return query
    select h.id, h.lat, h.lng, h.accuracy_m, h.arrived_at, h.left_at
    from public.location_history h
    where h.user_id = p_user_id
      and h.left_at >= p_from and h.arrived_at <= p_to
      and h.arrived_at >= since
      and (is_owner or not h.in_bubble)
    order by h.arrived_at
    limit 5000;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Liens d'invitation.
-- -----------------------------------------------------------------------------
-- Le créateur du lien a-t-il toujours le droit d'inviter ?
create or replace function private.invite_link_creator_allowed(link public.invite_links)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case link.kind
    when 'group' then exists (
      select 1 from public.group_members gm
      where gm.group_id = link.group_id and gm.user_id = link.created_by and gm.role in ('owner', 'admin'))
    when 'event' then exists (
      select 1 from public.events e where e.id = link.event_id and e.organizer_id = link.created_by)
    else true
  end;
$$;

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
      when l.revoked_at is not null or not private.invite_link_creator_allowed(l) then 'revoked'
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
  if not found or link.revoked_at is not null or link.expires_at <= now()
     or not private.invite_link_creator_allowed(link) then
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

-- Quitter le groupe, en être retiré ou redevenir simple membre révoque ses liens.
create or replace function private.on_group_member_lost_admin()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.invite_links set revoked_at = now()
  where kind = 'group' and group_id = old.group_id and created_by = old.user_id and revoked_at is null;
  return null;
end;
$$;

create trigger group_members_revoke_invite_links_on_delete
  after delete on public.group_members
  for each row execute function private.on_group_member_lost_admin();

create trigger group_members_revoke_invite_links_on_demotion
  after update of role on public.group_members
  for each row when (new.role not in ('owner', 'admin') and old.role in ('owner', 'admin'))
  execute function private.on_group_member_lost_admin();

-- Liens de groupe déjà orphelins (créateur parti ou rétrogradé).
update public.invite_links l set revoked_at = now()
where l.kind = 'group' and l.revoked_at is null and not private.invite_link_creator_allowed(l);

-- -----------------------------------------------------------------------------
-- 3. Suppression d'un message : texte, image et sondage.
-- -----------------------------------------------------------------------------
drop function public.delete_message(uuid);

-- Renvoie le chemin de l'image (bucket chat-images) que l'auteur doit supprimer.
create function public.delete_message(p_message_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  old_image text;
begin
  select m.image_path into old_image from public.messages m
  where m.id = p_message_id and m.sender_id = auth.uid() and m.kind <> 'system' and m.deleted_at is null
  for update;
  if not found then
    raise exception 'message not found' using errcode = 'P0002';
  end if;
  update public.messages set deleted_at = now(), body = null, image_path = null where id = p_message_id;
  delete from public.message_reactions where message_id = p_message_id;
  delete from public.polls where message_id = p_message_id;
  return old_image;
end;
$$;

grant execute on function public.delete_message(uuid) to authenticated;

-- Messages déjà supprimés : plus de chemin d'image ni de sondage.
update public.messages set image_path = null where deleted_at is not null and image_path is not null;
delete from public.polls p using public.messages m where m.id = p.message_id and m.deleted_at is not null;

-- -----------------------------------------------------------------------------
-- 4. Blocage.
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
  -- Contacts d'urgence, alertes SOS et check-ins reçus : plus aucune position.
  delete from public.emergency_contacts
  where (owner_id = me and contact_id = p_user_id) or (owner_id = p_user_id and contact_id = me);
  delete from public.sos_alert_recipients r
  using public.sos_alerts a
  where r.alert_id = a.id
    and ((a.user_id = me and r.recipient_id = p_user_id) or (a.user_id = p_user_id and r.recipient_id = me));
  delete from public.check_in_recipients r
  using public.check_ins c
  where r.check_in_id = c.id
    and ((c.user_id = me and r.recipient_id = p_user_id) or (c.user_id = p_user_id and r.recipient_id = me));
end;
$$;

-- Blocages déjà en place.
delete from public.emergency_contacts c
using public.user_blocks b
where (b.blocker_id = c.owner_id and b.blocked_id = c.contact_id)
   or (b.blocker_id = c.contact_id and b.blocked_id = c.owner_id);
delete from public.sos_alert_recipients r
using public.sos_alerts a, public.user_blocks b
where r.alert_id = a.id
  and ((b.blocker_id = a.user_id and b.blocked_id = r.recipient_id)
    or (b.blocker_id = r.recipient_id and b.blocked_id = a.user_id));
delete from public.check_in_recipients r
using public.check_ins c, public.user_blocks b
where r.check_in_id = c.id
  and ((b.blocker_id = c.user_id and b.blocked_id = r.recipient_id)
    or (b.blocker_id = r.recipient_id and b.blocked_id = c.user_id));

-- -----------------------------------------------------------------------------
-- 5. Fonctions d'aide : réservées aux politiques et aux autres fonctions.
-- -----------------------------------------------------------------------------
-- L'utilisateur connecté est-il en relation avec p_other (profil visible) ?
create or replace function public.is_connected_with(p_other uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.are_connected((select auth.uid()), p_other);
$$;

-- L'utilisateur connecté peut-il lire la position exacte en direct de p_owner ?
create or replace function public.can_view_live_position(p_owner uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.can_see_live_position(p_owner, (select auth.uid()))
    and (p_owner = (select auth.uid()) or not public.has_active_bubble(p_owner));
$$;

grant execute on function public.is_connected_with(uuid) to authenticated;
grant execute on function public.can_view_live_position(uuid) to authenticated;

drop policy "profiles: lecture de son profil, des profils publics et des relations" on public.profiles;
create policy "profiles: lecture de son profil, des profils publics et des relations"
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or profile_visibility = 'public'
    or public.is_connected_with(id)
  );

-- Realtime applique aussi cette politique.
drop policy "live_positions: soi-même ou destinataire d'un partage actif hors bulle" on public.live_positions;
create policy "live_positions: soi-même ou destinataire d'un partage actif hors bulle"
  on public.live_positions for select to authenticated
  using (public.can_view_live_position(user_id));

revoke execute on function public.are_connected(uuid, uuid) from authenticated;
revoke execute on function public.are_friends(uuid, uuid) from authenticated;
revoke execute on function public.is_blocked_between(uuid, uuid) from authenticated;
revoke execute on function public.group_role_of(uuid, uuid) from authenticated;
revoke execute on function public.location_access_level(uuid, uuid) from authenticated;
revoke execute on function public.can_see_live_position(uuid, uuid) from authenticated;
revoke execute on function public.has_active_bubble(uuid) from authenticated;

revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
