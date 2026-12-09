-- =============================================================================
-- Phase 2 : amitiés, groupes, membres, invitations.
--
-- Principe : les lectures passent par la RLS ; toutes les écritures qui touchent
-- plusieurs lignes ou demandent des règles métier passent par des fonctions SQL
-- (security definer) qui revérifient l'autorisation. Appartenir à un groupe ne
-- donne JAMAIS accès à la localisation (voir phase 3 : location_grants).
-- =============================================================================

create type public.friendship_status as enum ('pending', 'accepted');
create type public.group_role as enum ('owner', 'admin', 'member');
create type public.invitation_status as enum ('pending', 'accepted', 'declined', 'cancelled');

-- -----------------------------------------------------------------------------
-- Amitiés : une ligne par paire (user_a < user_b).
-- -----------------------------------------------------------------------------
create table public.friendships (
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  status public.friendship_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  primary key (user_a, user_b),
  constraint friendships_ordered check (user_a < user_b),
  constraint friendships_requester check (requested_by in (user_a, user_b))
);

create index friendships_user_b_idx on public.friendships (user_b);

-- -----------------------------------------------------------------------------
-- Groupes.
-- -----------------------------------------------------------------------------
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null constraint groups_name_length check (char_length(btrim(name)) between 1 and 60),
  description text constraint groups_description_length check (char_length(description) <= 280),
  avatar_path text constraint groups_avatar_path_folder check (
    avatar_path is null or split_part(avatar_path, '/', 1) = id::text
  ),
  color text not null default '#208AEF' constraint groups_color_format check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger groups_set_updated_at
  before update on public.groups
  for each row execute function public.set_updated_at();

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.group_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index group_members_user_idx on public.group_members (user_id);
-- Un seul propriétaire par groupe.
create unique index group_members_one_owner_idx on public.group_members (group_id) where role = 'owner';

create table public.group_invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  inviter_id uuid references public.profiles (id) on delete set null,
  invitee_id uuid not null references public.profiles (id) on delete cascade,
  status public.invitation_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  expires_at timestamptz not null default now() + interval '30 days'
);

create unique index group_invitations_one_pending_idx
  on public.group_invitations (group_id, invitee_id) where status = 'pending';
create index group_invitations_invitee_idx
  on public.group_invitations (invitee_id) where status = 'pending';

-- -----------------------------------------------------------------------------
-- Fonctions d'aide aux politiques RLS.
-- -----------------------------------------------------------------------------
create or replace function public.group_role_of(p_group_id uuid, p_user_id uuid default auth.uid())
returns public.group_role
language sql stable security definer set search_path = ''
as $$
  select gm.role from public.group_members gm
  where gm.group_id = p_group_id and gm.user_id = p_user_id;
$$;

create or replace function public.is_group_member(p_group_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_group_admin(p_group_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = (select auth.uid())
      and gm.role in ('owner', 'admin')
  );
$$;

create or replace function public.are_friends(user_a uuid, user_b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where f.user_a = least(are_friends.user_a, are_friends.user_b)
      and f.user_b = greatest(are_friends.user_a, are_friends.user_b)
      and f.status = 'accepted'
  );
$$;

-- Redéfinition (phase 1 : toujours false) : amis OU membres d'un même groupe.
-- Sert uniquement à la visibilité des PROFILS, jamais de la localisation.
create or replace function public.are_connected(user_a uuid, user_b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select user_a = user_b
    or public.are_friends(user_a, user_b)
    or exists (
      select 1
      from public.group_members ga
      join public.group_members gb on gb.group_id = ga.group_id
      where ga.user_id = are_connected.user_a and gb.user_id = are_connected.user_b
    );
$$;

grant execute on function public.group_role_of(uuid, uuid) to authenticated;
grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.is_group_admin(uuid) to authenticated;
grant execute on function public.are_friends(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- RLS.
-- -----------------------------------------------------------------------------
alter table public.friendships enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invitations enable row level security;

revoke all on public.friendships, public.groups, public.group_members, public.group_invitations
  from anon, authenticated;
grant select on public.friendships, public.groups, public.group_members, public.group_invitations
  to authenticated;
grant update (name, description, color, avatar_path) on public.groups to authenticated;

create policy "friendships: les deux personnes concernées"
  on public.friendships for select to authenticated
  using ((select auth.uid()) in (user_a, user_b));

create policy "groups: membres et personnes invitées"
  on public.groups for select to authenticated
  using (
    public.is_group_member(id)
    or exists (
      select 1 from public.group_invitations gi
      where gi.group_id = groups.id and gi.invitee_id = (select auth.uid()) and gi.status = 'pending'
    )
  );

create policy "groups: modification par les administrateurs"
  on public.groups for update to authenticated
  using (public.is_group_admin(id))
  with check (public.is_group_admin(id));

create policy "group_members: visibles par les membres du groupe"
  on public.group_members for select to authenticated
  using (public.is_group_member(group_id));

create policy "group_invitations: invité ou administrateurs du groupe"
  on public.group_invitations for select to authenticated
  using (invitee_id = (select auth.uid()) or public.is_group_admin(group_id));

-- -----------------------------------------------------------------------------
-- Amitiés : fonctions.
-- -----------------------------------------------------------------------------
create or replace function public.send_friend_request(p_target uuid)
returns public.friendship_status
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  existing public.friendships;
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_target is null or p_target = me then
    raise exception 'invalid target' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_target) then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;

  select * into existing from public.friendships
  where user_a = least(me, p_target) and user_b = greatest(me, p_target)
  for update;

  if found then
    -- Demande croisée : l'autre personne avait déjà demandé → acceptation.
    if existing.status = 'pending' and existing.requested_by = p_target then
      update public.friendships set status = 'accepted', responded_at = now()
      where user_a = existing.user_a and user_b = existing.user_b;
      return 'accepted';
    end if;
    return existing.status;
  end if;

  insert into public.friendships (user_a, user_b, requested_by)
  values (least(me, p_target), greatest(me, p_target), me);
  return 'pending';
end;
$$;

create or replace function public.respond_friend_request(p_requester uuid, p_accept boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if p_accept then
    update public.friendships set status = 'accepted', responded_at = now()
    where user_a = least(me, p_requester) and user_b = greatest(me, p_requester)
      and requested_by = p_requester and status = 'pending';
  else
    delete from public.friendships
    where user_a = least(me, p_requester) and user_b = greatest(me, p_requester)
      and requested_by = p_requester and status = 'pending';
  end if;
  if not found then
    raise exception 'friend request not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Supprime un ami, annule sa demande ou refuse une demande reçue.
create or replace function public.remove_friendship(p_other uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.friendships
  where user_a = least(auth.uid(), p_other) and user_b = greatest(auth.uid(), p_other);
$$;

-- Liste des amitiés avec l'identité minimale de l'autre personne (y compris
-- pour une demande reçue d'un profil privé, afin de pouvoir y répondre).
create or replace function public.list_my_friendships()
returns table (
  user_id uuid, username text, display_name text, avatar_path text,
  status public.friendship_status, direction text, created_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.username::text, p.display_name, p.avatar_path, f.status,
    case when f.status = 'accepted' then 'mutual'
         when f.requested_by = auth.uid() then 'outgoing'
         else 'incoming' end,
    f.created_at
  from public.friendships f
  join public.profiles p on p.id = case when f.user_a = auth.uid() then f.user_b else f.user_a end
  where auth.uid() in (f.user_a, f.user_b)
  order by f.status, p.display_name;
$$;

grant execute on function public.send_friend_request(uuid) to authenticated;
grant execute on function public.respond_friend_request(uuid, boolean) to authenticated;
grant execute on function public.remove_friendship(uuid) to authenticated;
grant execute on function public.list_my_friendships() to authenticated;

-- -----------------------------------------------------------------------------
-- Groupes : fonctions.
-- -----------------------------------------------------------------------------
create or replace function public.create_group(p_name text, p_description text default null, p_color text default '#208AEF')
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  insert into public.groups (name, description, color, created_by)
  values (btrim(p_name), nullif(btrim(p_description), ''), coalesce(p_color, '#208AEF'), me)
  returning id into new_id;
  insert into public.group_members (group_id, user_id, role) values (new_id, me, 'owner');
  return new_id;
end;
$$;

create or replace function public.delete_group(p_group_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.group_role_of(p_group_id) is distinct from 'owner' then
    raise exception 'only the owner can delete the group' using errcode = '42501';
  end if;
  delete from public.groups where id = p_group_id;
end;
$$;

create or replace function public.invite_to_group(p_group_id uuid, p_invitee uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  invitation_id uuid;
begin
  if not public.is_group_admin(p_group_id) then
    raise exception 'only admins can invite' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_invitee) then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.group_members where group_id = p_group_id and user_id = p_invitee) then
    raise exception 'already a member' using errcode = '23505';
  end if;

  -- Expire une éventuelle invitation périmée avant d'en créer une nouvelle.
  update public.group_invitations set status = 'cancelled'
  where group_id = p_group_id and invitee_id = p_invitee and status = 'pending' and expires_at <= now();

  select id into invitation_id from public.group_invitations
  where group_id = p_group_id and invitee_id = p_invitee and status = 'pending';
  if found then
    return invitation_id;
  end if;

  insert into public.group_invitations (group_id, inviter_id, invitee_id)
  values (p_group_id, auth.uid(), p_invitee)
  returning id into invitation_id;
  return invitation_id;
end;
$$;

create or replace function public.respond_to_group_invitation(p_invitation_id uuid, p_accept boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  inv public.group_invitations;
begin
  select * into inv from public.group_invitations
  where id = p_invitation_id and invitee_id = auth.uid() and status = 'pending'
  for update;
  if not found or inv.expires_at <= now() then
    raise exception 'invitation not found or expired' using errcode = 'P0002';
  end if;

  update public.group_invitations
  set status = case when p_accept then 'accepted'::public.invitation_status else 'declined' end,
      responded_at = now()
  where id = p_invitation_id;

  if p_accept then
    insert into public.group_members (group_id, user_id, role)
    values (inv.group_id, inv.invitee_id, 'member')
    on conflict do nothing;
  end if;
end;
$$;

create or replace function public.cancel_group_invitation(p_invitation_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  gid uuid;
begin
  select group_id into gid from public.group_invitations where id = p_invitation_id and status = 'pending';
  if gid is null or not public.is_group_admin(gid) then
    raise exception 'invitation not found' using errcode = 'P0002';
  end if;
  update public.group_invitations set status = 'cancelled', responded_at = now() where id = p_invitation_id;
end;
$$;

-- Garantit qu'un groupe a toujours un propriétaire, quelle que soit la cause du
-- départ (départ volontaire, suppression de compte) : la propriété passe au plus
-- ancien administrateur, sinon au plus ancien membre ; sans membre restant, le
-- groupe est supprimé.
create or replace function public.ensure_group_owner()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  successor uuid;
begin
  if old.role <> 'owner' or not exists (select 1 from public.groups where id = old.group_id) then
    return null;
  end if;
  select user_id into successor from public.group_members
  where group_id = old.group_id
  order by (role = 'admin') desc, joined_at asc
  limit 1;
  if successor is null then
    delete from public.groups where id = old.group_id;
  else
    update public.group_members set role = 'owner' where group_id = old.group_id and user_id = successor;
  end if;
  return null;
end;
$$;

create trigger group_members_ensure_owner
  after delete on public.group_members
  for each row execute function public.ensure_group_owner();

create or replace function public.leave_group(p_group_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.group_members where group_id = p_group_id and user_id = auth.uid();
  if not found then
    raise exception 'not a member' using errcode = 'P0002';
  end if;
end;
$$;

-- Exclure un membre : un administrateur exclut des membres ; seul le
-- propriétaire peut exclure un administrateur ; personne n'exclut le propriétaire.
create or replace function public.remove_group_member(p_group_id uuid, p_user_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  caller_role public.group_role := public.group_role_of(p_group_id);
  target_role public.group_role := public.group_role_of(p_group_id, p_user_id);
begin
  if target_role is null then
    raise exception 'not a member' using errcode = 'P0002';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'use leave_group to leave' using errcode = '22023';
  end if;
  if target_role = 'owner'
     or caller_role is null or caller_role = 'member'
     or (target_role = 'admin' and caller_role <> 'owner') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.group_members where group_id = p_group_id and user_id = p_user_id;
end;
$$;

-- Nommer ou retirer un administrateur (propriétaire et administrateurs peuvent
-- promouvoir ; seul le propriétaire peut rétrograder un administrateur).
create or replace function public.set_group_member_role(p_group_id uuid, p_user_id uuid, p_role public.group_role)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  caller_role public.group_role := public.group_role_of(p_group_id);
  target_role public.group_role := public.group_role_of(p_group_id, p_user_id);
begin
  if p_role = 'owner' then
    raise exception 'use transfer_group_ownership' using errcode = '22023';
  end if;
  if target_role is null then
    raise exception 'not a member' using errcode = 'P0002';
  end if;
  if target_role = 'owner'
     or caller_role is null or caller_role = 'member'
     or (target_role = 'admin' and p_role = 'member' and caller_role <> 'owner') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.group_members set role = p_role where group_id = p_group_id and user_id = p_user_id;
end;
$$;

create or replace function public.transfer_group_ownership(p_group_id uuid, p_new_owner uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.group_role_of(p_group_id) is distinct from 'owner' then
    raise exception 'only the owner can transfer ownership' using errcode = '42501';
  end if;
  if public.group_role_of(p_group_id, p_new_owner) is null or p_new_owner = auth.uid() then
    raise exception 'invalid new owner' using errcode = '22023';
  end if;
  update public.group_members set role = 'admin' where group_id = p_group_id and user_id = auth.uid();
  update public.group_members set role = 'owner' where group_id = p_group_id and user_id = p_new_owner;
end;
$$;

-- Invitations reçues, avec le nom du groupe et de la personne qui invite.
create or replace function public.list_my_group_invitations()
returns table (
  id uuid, group_id uuid, group_name text, group_color text, group_avatar_path text,
  inviter_display_name text, member_count integer, created_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select gi.id, g.id, g.name, g.color, g.avatar_path, p.display_name,
    (select count(*)::int from public.group_members gm where gm.group_id = g.id),
    gi.created_at
  from public.group_invitations gi
  join public.groups g on g.id = gi.group_id
  left join public.profiles p on p.id = gi.inviter_id
  where gi.invitee_id = auth.uid() and gi.status = 'pending' and gi.expires_at > now()
  order by gi.created_at desc;
$$;

-- Mes groupes avec mon rôle et le nombre de membres.
create or replace function public.list_my_groups()
returns table (
  id uuid, name text, description text, color text, avatar_path text,
  my_role public.group_role, member_count integer, created_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select g.id, g.name, g.description, g.color, g.avatar_path, me.role,
    (select count(*)::int from public.group_members gm where gm.group_id = g.id),
    g.created_at
  from public.group_members me
  join public.groups g on g.id = me.group_id
  where me.user_id = auth.uid()
  order by g.name;
$$;

-- Membres d'un groupe (identité minimale), réservé aux membres.
create or replace function public.list_group_members(p_group_id uuid)
returns table (
  user_id uuid, username text, display_name text, avatar_path text,
  role public.group_role, joined_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.username::text, p.display_name, p.avatar_path, gm.role, gm.joined_at
  from public.group_members gm
  join public.profiles p on p.id = gm.user_id
  where gm.group_id = p_group_id and public.is_group_member(p_group_id)
  order by case gm.role when 'owner' then 0 when 'admin' then 1 else 2 end, p.display_name;
$$;

-- Invitations en attente d'un groupe (pour ses administrateurs).
create or replace function public.list_group_pending_invitations(p_group_id uuid)
returns table (id uuid, invitee_id uuid, username text, display_name text, avatar_path text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select gi.id, p.id, p.username::text, p.display_name, p.avatar_path, gi.created_at
  from public.group_invitations gi
  join public.profiles p on p.id = gi.invitee_id
  where gi.group_id = p_group_id and gi.status = 'pending' and gi.expires_at > now()
    and public.is_group_admin(p_group_id)
  order by gi.created_at desc;
$$;

grant execute on function public.list_group_pending_invitations(uuid) to authenticated;
grant execute on function public.create_group(text, text, text) to authenticated;
grant execute on function public.delete_group(uuid) to authenticated;
grant execute on function public.invite_to_group(uuid, uuid) to authenticated;
grant execute on function public.respond_to_group_invitation(uuid, boolean) to authenticated;
grant execute on function public.cancel_group_invitation(uuid) to authenticated;
grant execute on function public.leave_group(uuid) to authenticated;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;
grant execute on function public.set_group_member_role(uuid, uuid, public.group_role) to authenticated;
grant execute on function public.transfer_group_ownership(uuid, uuid) to authenticated;
grant execute on function public.list_my_group_invitations() to authenticated;
grant execute on function public.list_my_groups() to authenticated;
grant execute on function public.list_group_members(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Images des groupes : bucket public, fichiers aléatoires dans « <group_id>/ »,
-- écriture réservée aux administrateurs du groupe.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('group-images', 'group-images', true, 2 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create or replace function public.can_manage_group_folder(p_folder text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_folder ~ '^[0-9a-f-]{36}$' and public.is_group_admin(p_folder::uuid);
$$;
grant execute on function public.can_manage_group_folder(text) to authenticated;

create policy "group-images: ajout par les administrateurs"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'group-images' and public.can_manage_group_folder((storage.foldername(name))[1]));

create policy "group-images: lecture par les administrateurs"
  on storage.objects for select to authenticated
  using (bucket_id = 'group-images' and public.can_manage_group_folder((storage.foldername(name))[1]));

create policy "group-images: suppression par les administrateurs"
  on storage.objects for delete to authenticated
  using (bucket_id = 'group-images' and public.can_manage_group_folder((storage.foldername(name))[1]));
