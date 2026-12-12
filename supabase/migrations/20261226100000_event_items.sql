-- =============================================================================
-- Sorties : liste « Qui ramène quoi ? ».
--
--  - Réservée à l'organisateur et aux invités qui n'ont pas refusé
--    (is_expense_participant), en lecture comme en écriture.
--  - Chacun ajoute des éléments, s'en charge (ou se désiste) et les coche.
--  - L'auteur d'un élément et l'organisateur peuvent le supprimer.
--  - 100 éléments au plus par sortie ; aucune modification après annulation.
-- =============================================================================

create table public.event_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  label text not null constraint event_items_label_length check (char_length(btrim(label)) between 1 and 100),
  created_by uuid references public.profiles (id) on delete set null,
  assigned_to uuid references public.profiles (id) on delete set null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create index event_items_event_idx on public.event_items (event_id, created_at);
create index event_items_assigned_idx on public.event_items (assigned_to);
create index event_items_created_by_idx on public.event_items (created_by);

alter table public.event_items enable row level security;
revoke all on public.event_items from anon, authenticated;
grant select on public.event_items to authenticated;

create policy "event_items: participants de la sortie"
  on public.event_items for select to authenticated
  using (public.is_expense_participant(event_id, (select auth.uid())));

-- Vérifie qu'on peut modifier la liste d'une sortie (participant, sortie active).
create or replace function private.require_items_access(p_event_id uuid)
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_expense_participant(p_event_id, auth.uid()) then
    raise exception 'not a participant' using errcode = '42501';
  end if;
  if exists (select 1 from public.events where id = p_event_id and status = 'cancelled') then
    raise exception 'event cancelled' using errcode = '22023';
  end if;
end;
$$;

create or replace function public.add_event_item(p_event_id uuid, p_label text, p_assign_to_me boolean default false)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  label text := btrim(p_label);
  new_id uuid;
begin
  perform private.require_items_access(p_event_id);
  if label is null or char_length(label) not between 1 and 100 then
    raise exception 'invalid label' using errcode = '22023';
  end if;
  if (select count(*) from public.event_items where event_id = p_event_id) >= 100 then
    raise exception 'too many items' using errcode = '22023';
  end if;
  insert into public.event_items (event_id, label, created_by, assigned_to)
  values (p_event_id, label, auth.uid(), case when coalesce(p_assign_to_me, false) then auth.uid() end)
  returning id into new_id;
  return new_id;
end;
$$;

-- Se charger d'un élément libre (p_claim = true) ou se désister (false).
create or replace function public.claim_event_item(p_item_id uuid, p_claim boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  item public.event_items;
begin
  select * into item from public.event_items where id = p_item_id;
  if item.id is null or not public.is_expense_participant(item.event_id, auth.uid()) then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  perform private.require_items_access(item.event_id);
  if p_claim then
    if item.assigned_to is not null and item.assigned_to <> auth.uid() then
      raise exception 'already taken' using errcode = '23505';
    end if;
    update public.event_items set assigned_to = auth.uid() where id = p_item_id;
  else
    if item.assigned_to is distinct from auth.uid() then
      raise exception 'not yours' using errcode = '42501';
    end if;
    update public.event_items set assigned_to = null, done = false where id = p_item_id;
  end if;
end;
$$;

create or replace function public.set_event_item_done(p_item_id uuid, p_done boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  item public.event_items;
begin
  select * into item from public.event_items where id = p_item_id;
  if item.id is null or not public.is_expense_participant(item.event_id, auth.uid()) then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  perform private.require_items_access(item.event_id);
  update public.event_items set done = coalesce(p_done, false) where id = p_item_id;
end;
$$;

create or replace function public.delete_event_item(p_item_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  item public.event_items;
begin
  select * into item from public.event_items where id = p_item_id;
  if item.id is null or not public.is_expense_participant(item.event_id, auth.uid()) then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  if item.created_by is distinct from auth.uid() and not public.is_event_organizer(item.event_id) then
    raise exception 'only the author or the organizer can delete' using errcode = '42501';
  end if;
  delete from public.event_items where id = p_item_id;
end;
$$;

create or replace function public.list_event_items(p_event_id uuid)
returns table (
  id uuid, label text, created_by uuid, assigned_to uuid,
  assigned_name text, assigned_avatar_path text, done boolean, created_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select i.id, i.label, i.created_by, i.assigned_to, p.display_name, p.avatar_path, i.done, i.created_at
  from public.event_items i
  left join public.profiles p on p.id = i.assigned_to
  where i.event_id = p_event_id and public.is_expense_participant(p_event_id, auth.uid())
  order by i.done, i.created_at;
$$;

revoke execute on function private.require_items_access(uuid) from public, anon, authenticated;
grant execute on function public.add_event_item(uuid, text, boolean) to authenticated;
grant execute on function public.claim_event_item(uuid, boolean) to authenticated;
grant execute on function public.set_event_item_done(uuid, boolean) to authenticated;
grant execute on function public.delete_event_item(uuid) to authenticated;
grant execute on function public.list_event_items(uuid) to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
