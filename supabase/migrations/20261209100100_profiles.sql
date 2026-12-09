-- =============================================================================
-- Profils utilisateurs (1-1 avec auth.users).
-- =============================================================================

create type public.profile_visibility as enum ('private', 'public');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username extensions.citext not null unique
    constraint profiles_username_format check (username ~ '^[A-Za-z0-9_.]{3,30}$'),
  display_name text not null
    constraint profiles_display_name_length check (char_length(btrim(display_name)) between 1 and 60),
  first_name text constraint profiles_first_name_length check (char_length(first_name) <= 60),
  last_name text constraint profiles_last_name_length check (char_length(last_name) <= 60),
  bio text constraint profiles_bio_length check (char_length(bio) <= 160),
  -- Chemin de l'avatar dans le bucket « avatars » : « <user_id>/<fichier> ».
  avatar_path text constraint profiles_avatar_path_owner check (
    avatar_path is null or split_part(avatar_path, '/', 1) = id::text
  ),
  -- private (défaut) : profil complet visible uniquement par ses relations.
  -- public : profil complet visible par tout utilisateur connecté.
  profile_visibility public.profile_visibility not null default 'private',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Profil public d''un utilisateur. Ne contient aucune donnée de localisation.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Création automatique du profil à l'inscription.
-- Le pseudo demandé (raw_user_meta_data.username) est utilisé s'il est valide et
-- libre ; sinon un pseudo unique est généré (l'utilisateur pourra le modifier).
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text := nullif(btrim(new.raw_user_meta_data ->> 'username'), '');
  requested_name text := nullif(btrim(new.raw_user_meta_data ->> 'display_name'), '');
  final_username text;
begin
  if requested_username is not null
     and requested_username ~ '^[A-Za-z0-9_.]{3,30}$'
     and not exists (select 1 from public.profiles p where p.username operator(extensions.=) requested_username::extensions.citext)
  then
    final_username := requested_username;
  else
    final_username := 'amigo_' || substr(replace(new.id::text, '-', ''), 1, 12);
  end if;

  insert into public.profiles (id, username, display_name)
  values (new.id, final_username, left(coalesce(requested_name, final_username), 60));

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- Droits et RLS.
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- Seules ces colonnes sont modifiables par l'utilisateur (pas id, ni horodatages).
grant update (username, display_name, first_name, last_name, bio, avatar_path, profile_visibility)
  on public.profiles to authenticated;

create policy "profiles: lecture de son profil, des profils publics et des relations"
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or profile_visibility = 'public'
    or public.are_connected((select auth.uid()), id)
  );

create policy "profiles: modification de son propre profil"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Pas de policy INSERT/DELETE : création par trigger, suppression en cascade
-- depuis auth.users (Edge Function delete-account).

-- -----------------------------------------------------------------------------
-- Recherche d'un utilisateur par pseudo exact (pour l'inviter).
-- Ne renvoie que l'identité minimale, même pour un profil privé, comme un
-- « compte privé » classique : on peut être trouvé, pas consulté.
-- -----------------------------------------------------------------------------
create or replace function public.find_profile_by_username(search_username text)
returns table (id uuid, username text, display_name text, avatar_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username::text, p.display_name, p.avatar_path
  from public.profiles p
  where (select auth.uid()) is not null
    and p.username operator(extensions.=) btrim(search_username)::extensions.citext;
$$;

grant execute on function public.find_profile_by_username(text) to authenticated;

-- -----------------------------------------------------------------------------
-- Disponibilité d'un pseudo (formulaire d'inscription / édition du profil).
-- -----------------------------------------------------------------------------
create or replace function public.is_username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select btrim(candidate) ~ '^[A-Za-z0-9_.]{3,30}$'
     and not exists (
       select 1 from public.profiles p
       where p.username operator(extensions.=) btrim(candidate)::extensions.citext
         and p.id is distinct from (select auth.uid())
     );
$$;

grant execute on function public.is_username_available(text) to anon, authenticated;
