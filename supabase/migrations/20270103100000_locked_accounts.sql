-- =============================================================================
-- Comptes verrouillés : comptes de démonstration partagés (mot de passe public).
--
--  - Tout le monde peut s'y connecter, mais personne ne peut changer leur mot
--    de passe, leur e-mail ou leur téléphone, ni les supprimer.
--  - La liste est remplie par seed.sql (serveur de développement uniquement) ;
--    elle reste vide en production.
-- =============================================================================

create table public.locked_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Aucun accès depuis l'API : lue par les triggers et par l'Edge Function
-- delete-account (clé de service).
alter table public.locked_accounts enable row level security;
revoke all on public.locked_accounts from anon, authenticated;

create or replace function private.protect_locked_accounts()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.locked_accounts where user_id = old.id) then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' then
    raise exception 'locked account cannot be deleted' using errcode = '42501';
  end if;
  if new.encrypted_password is distinct from old.encrypted_password
     or new.email is distinct from old.email
     or coalesce(new.email_change, '') is distinct from coalesce(old.email_change, '')
     or new.phone is distinct from old.phone
     or coalesce(new.phone_change, '') is distinct from coalesce(old.phone_change, '') then
    raise exception 'locked account credentials cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger protect_locked_accounts
  before update or delete on auth.users
  for each row execute function private.protect_locked_accounts();
