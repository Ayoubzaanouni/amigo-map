-- =============================================================================
-- Dépenses partagées par sortie (fonctionnement type Tricount).
--
--  - Un carnet (expense_books) par sortie, créé à la demande, dans une devise.
--  - Participants possibles : l'organisateur et les invités qui n'ont pas refusé.
--  - Chaque dépense a un payeur et des bénéficiaires (expense_shares) : partage
--    égal, ou montants personnalisés dont la somme doit égaler le montant.
--  - Les montants sont des entiers en CENTIMES (aucune erreur d'arrondi). En
--    partage égal, les centimes restants sont attribués de façon déterministe.
--  - Remboursements (expense_settlements) : « A a remboursé X à B ».
--  - Solde = payé − dû + remboursements envoyés − remboursements reçus.
--  - Lecture : participants de la sortie (RLS). Écriture : fonctions uniquement.
-- =============================================================================

alter type public.notification_type add value if not exists 'expense_added';

create table public.expense_books (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique references public.events (id) on delete cascade,
  currency text not null default 'EUR' constraint expense_books_currency check (currency ~ '^[A-Z]{3}$'),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create type public.expense_category as enum (
  'food', 'drinks', 'transport', 'lodging', 'activity', 'shopping', 'other'
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.expense_books (id) on delete cascade,
  title text not null constraint expenses_title_length check (char_length(btrim(title)) between 1 and 100),
  amount_cents bigint not null constraint expenses_amount check (amount_cents between 1 and 100000000),
  paid_by uuid not null references public.profiles (id) on delete cascade,
  category public.expense_category not null default 'other',
  spent_on date not null default current_date,
  split_mode text not null default 'equal' constraint expenses_split_mode check (split_mode in ('equal', 'amounts')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index expenses_book_idx on public.expenses (book_id, spent_on desc, created_at desc);

create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

create table public.expense_shares (
  expense_id uuid not null references public.expenses (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount_cents bigint not null constraint expense_shares_amount check (amount_cents >= 0),
  primary key (expense_id, user_id)
);

create index expense_shares_user_idx on public.expense_shares (user_id);

create table public.expense_settlements (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.expense_books (id) on delete cascade,
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  amount_cents bigint not null constraint expense_settlements_amount check (amount_cents between 1 and 100000000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint expense_settlements_distinct check (from_user <> to_user)
);

create index expense_settlements_book_idx on public.expense_settlements (book_id);

-- -----------------------------------------------------------------------------
-- Droits.
-- -----------------------------------------------------------------------------

-- Participant « financier » d'une sortie : organisateur ou invité n'ayant pas refusé.
create or replace function public.is_expense_participant(p_event_id uuid, p_user_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.events e where e.id = p_event_id and e.organizer_id = p_user_id)
      or exists (
        select 1 from public.event_invitations i
        where i.event_id = p_event_id and i.invitee_id = p_user_id and i.status <> 'declined'
      );
$$;

create or replace function public.book_event_id(p_book_id uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select event_id from public.expense_books where id = p_book_id;
$$;

grant execute on function public.is_expense_participant(uuid, uuid) to authenticated;

alter table public.expense_books enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.expense_settlements enable row level security;
revoke all on public.expense_books, public.expenses, public.expense_shares, public.expense_settlements
  from anon, authenticated;
grant select on public.expense_books, public.expenses, public.expense_shares, public.expense_settlements
  to authenticated;

create policy "expense_books: participants de la sortie"
  on public.expense_books for select to authenticated
  using (public.is_event_participant(event_id));
create policy "expenses: participants de la sortie"
  on public.expenses for select to authenticated
  using (public.is_event_participant(public.book_event_id(book_id)));
create policy "expense_shares: participants de la sortie"
  on public.expense_shares for select to authenticated
  using (exists (
    select 1 from public.expenses x
    where x.id = expense_id and public.is_event_participant(public.book_event_id(x.book_id))
  ));
create policy "expense_settlements: participants de la sortie"
  on public.expense_settlements for select to authenticated
  using (public.is_event_participant(public.book_event_id(book_id)));

-- -----------------------------------------------------------------------------
-- Aides internes.
-- -----------------------------------------------------------------------------
create or replace function private.format_money(p_cents bigint, p_currency text)
returns text
language sql immutable set search_path = ''
as $$
  select replace(trim(to_char(p_cents / 100.0, '999999990.00')), '.', ',') || ' ' || p_currency;
$$;

-- Vérifie l'appartenance au carnet et renvoie la sortie concernée.
create or replace function private.require_book_member(p_book_id uuid)
returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare
  ev uuid := public.book_event_id(p_book_id);
begin
  if ev is null or not public.is_expense_participant(ev, auth.uid()) then
    raise exception 'not a participant of this expense book' using errcode = '42501';
  end if;
  return ev;
end;
$$;

-- Écrit les parts d'une dépense (partage égal ou montants personnalisés).
create or replace function private.write_expense_shares(
  p_expense_id uuid, p_event_id uuid, p_amount_cents bigint,
  p_beneficiaries uuid[], p_amounts bigint[]
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  n integer := coalesce(cardinality(p_beneficiaries), 0);
  base bigint;
  remainder bigint;
begin
  if n = 0 then
    raise exception 'at least one beneficiary is required' using errcode = '23514';
  end if;
  if (select count(distinct b) from unnest(p_beneficiaries) b) <> n then
    raise exception 'duplicate beneficiary' using errcode = '23514';
  end if;
  if exists (select 1 from unnest(p_beneficiaries) b where not public.is_expense_participant(p_event_id, b)) then
    raise exception 'beneficiaries must be participants of the outing' using errcode = '42501';
  end if;

  delete from public.expense_shares where expense_id = p_expense_id;

  if p_amounts is null then
    -- Partage égal ; les centimes restants vont aux premiers (ordre stable par identifiant).
    base := p_amount_cents / n;
    remainder := p_amount_cents % n;
    insert into public.expense_shares (expense_id, user_id, amount_cents)
    select p_expense_id, b, base + case when row_number() over (order by b) <= remainder then 1 else 0 end
    from unnest(p_beneficiaries) b;
  else
    if cardinality(p_amounts) <> n then
      raise exception 'one amount per beneficiary is required' using errcode = '23514';
    end if;
    if exists (select 1 from unnest(p_amounts) a where a is null or a < 0) then
      raise exception 'amounts must be positive' using errcode = '23514';
    end if;
    if (select sum(a) from unnest(p_amounts) a) <> p_amount_cents then
      raise exception 'shares must add up to the total amount' using errcode = '23514';
    end if;
    insert into public.expense_shares (expense_id, user_id, amount_cents)
    select p_expense_id, b, a from unnest(p_beneficiaries, p_amounts) as t(b, a);
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- API.
-- -----------------------------------------------------------------------------
create or replace function public.create_expense_book(p_event_id uuid, p_currency text default 'EUR')
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  book uuid;
begin
  if not public.is_expense_participant(p_event_id, auth.uid()) then
    raise exception 'only participants can create the expense book' using errcode = '42501';
  end if;
  insert into public.expense_books (event_id, currency, created_by)
  values (p_event_id, upper(coalesce(p_currency, 'EUR')), auth.uid())
  on conflict (event_id) do nothing
  returning id into book;
  if book is null then
    select id into book from public.expense_books where event_id = p_event_id;
  end if;
  return book;
end;
$$;

create or replace function public.add_expense(
  p_book_id uuid,
  p_title text,
  p_amount_cents bigint,
  p_paid_by uuid,
  p_beneficiaries uuid[],
  p_amounts bigint[] default null,
  p_category public.expense_category default 'other',
  p_spent_on date default current_date
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  ev uuid := private.require_book_member(p_book_id);
  new_id uuid;
  book public.expense_books;
  conv uuid;
  me text;
  payer text;
  share record;
begin
  if not public.is_expense_participant(ev, p_paid_by) then
    raise exception 'payer must be a participant of the outing' using errcode = '42501';
  end if;
  insert into public.expenses (book_id, title, amount_cents, paid_by, category, spent_on, split_mode, created_by)
  values (p_book_id, btrim(p_title), p_amount_cents, p_paid_by, p_category, coalesce(p_spent_on, current_date),
          case when p_amounts is null then 'equal' else 'amounts' end, auth.uid())
  returning id into new_id;
  perform private.write_expense_shares(new_id, ev, p_amount_cents, p_beneficiaries, p_amounts);

  -- Visible dans la conversation de la sortie et notifié aux bénéficiaires.
  select * into book from public.expense_books where id = p_book_id;
  select display_name into me from public.profiles where id = auth.uid();
  select display_name into payer from public.profiles where id = p_paid_by;
  select id into conv from public.conversations where event_id = ev;
  if conv is not null then
    perform private.system_message(conv,
      me || ' a ajouté la dépense « ' || btrim(p_title) || ' » : '
      || private.format_money(p_amount_cents, book.currency) || ', payée par ' || payer || '.');
  end if;
  for share in
    select s.user_id, s.amount_cents from public.expense_shares s
    where s.expense_id = new_id and s.user_id <> auth.uid() and s.amount_cents > 0
  loop
    perform private.notify(share.user_id, 'expense_added', 'Nouvelle dépense',
      '« ' || btrim(p_title) || ' » · votre part : ' || private.format_money(share.amount_cents, book.currency),
      jsonb_build_object('eventId', ev, 'expenses', true));
  end loop;
  return new_id;
end;
$$;

create or replace function public.update_expense(
  p_expense_id uuid,
  p_title text,
  p_amount_cents bigint,
  p_paid_by uuid,
  p_beneficiaries uuid[],
  p_amounts bigint[] default null,
  p_category public.expense_category default 'other',
  p_spent_on date default current_date
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  book_id uuid;
  ev uuid;
begin
  select x.book_id into book_id from public.expenses x where x.id = p_expense_id;
  if book_id is null then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;
  ev := private.require_book_member(book_id);
  if not public.is_expense_participant(ev, p_paid_by) then
    raise exception 'payer must be a participant of the outing' using errcode = '42501';
  end if;
  update public.expenses set
    title = btrim(p_title), amount_cents = p_amount_cents, paid_by = p_paid_by,
    category = p_category, spent_on = coalesce(p_spent_on, spent_on),
    split_mode = case when p_amounts is null then 'equal' else 'amounts' end
  where id = p_expense_id;
  perform private.write_expense_shares(p_expense_id, ev, p_amount_cents, p_beneficiaries, p_amounts);
end;
$$;

create or replace function public.delete_expense(p_expense_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  book_id uuid;
begin
  select x.book_id into book_id from public.expenses x where x.id = p_expense_id;
  if book_id is null then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;
  perform private.require_book_member(book_id);
  delete from public.expenses where id = p_expense_id;
end;
$$;

create or replace function public.add_settlement(p_book_id uuid, p_from uuid, p_to uuid, p_amount_cents bigint)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  ev uuid := private.require_book_member(p_book_id);
  new_id uuid;
begin
  if not public.is_expense_participant(ev, p_from) or not public.is_expense_participant(ev, p_to) then
    raise exception 'both people must be participants of the outing' using errcode = '42501';
  end if;
  insert into public.expense_settlements (book_id, from_user, to_user, amount_cents, created_by)
  values (p_book_id, p_from, p_to, p_amount_cents, auth.uid())
  returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.delete_settlement(p_settlement_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  book_id uuid;
begin
  select s.book_id into book_id from public.expense_settlements s where s.id = p_settlement_id;
  if book_id is null then
    raise exception 'settlement not found' using errcode = 'P0002';
  end if;
  perform private.require_book_member(book_id);
  delete from public.expense_settlements where id = p_settlement_id;
end;
$$;

-- Carnet d'une sortie (null s'il n'existe pas encore).
create or replace function public.get_expense_book(p_event_id uuid)
returns table (id uuid, currency text, total_cents bigint, expense_count integer)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.currency,
    coalesce((select sum(x.amount_cents) from public.expenses x where x.book_id = b.id), 0)::bigint,
    (select count(*)::int from public.expenses x where x.book_id = b.id)
  from public.expense_books b
  where b.event_id = p_event_id and public.is_event_participant(p_event_id);
$$;

-- Soldes : tous les participants possibles et toute personne ayant des écritures.
create or replace function public.get_expense_balances(p_book_id uuid)
returns table (
  user_id uuid, display_name text, avatar_path text,
  paid_cents bigint, owed_cents bigint, sent_cents bigint, received_cents bigint, balance_cents bigint
)
language sql stable security definer set search_path = ''
as $$
  with book as (
    select b.id, b.event_id from public.expense_books b
    where b.id = p_book_id and public.is_event_participant(b.event_id)
  ),
  people as (
    select e.organizer_id as uid from public.events e join book on book.event_id = e.id
    union
    select i.invitee_id from public.event_invitations i join book on book.event_id = i.event_id
    where i.status <> 'declined'
    union
    select x.paid_by from public.expenses x join book on book.id = x.book_id
    union
    select s.user_id from public.expense_shares s join public.expenses x on x.id = s.expense_id
    join book on book.id = x.book_id
    union
    select st.from_user from public.expense_settlements st join book on book.id = st.book_id
    union
    select st.to_user from public.expense_settlements st join book on book.id = st.book_id
  ),
  totals as (
    select p.uid,
      coalesce((select sum(x.amount_cents) from public.expenses x where x.book_id = p_book_id and x.paid_by = p.uid), 0) as paid,
      coalesce((select sum(s.amount_cents) from public.expense_shares s join public.expenses x on x.id = s.expense_id
                where x.book_id = p_book_id and s.user_id = p.uid), 0) as owed,
      coalesce((select sum(st.amount_cents) from public.expense_settlements st
                where st.book_id = p_book_id and st.from_user = p.uid), 0) as sent,
      coalesce((select sum(st.amount_cents) from public.expense_settlements st
                where st.book_id = p_book_id and st.to_user = p.uid), 0) as received
    from people p
  )
  select t.uid, pr.display_name, pr.avatar_path,
    t.paid::bigint, t.owed::bigint, t.sent::bigint, t.received::bigint,
    (t.paid - t.owed + t.sent - t.received)::bigint
  from totals t join public.profiles pr on pr.id = t.uid
  order by (t.paid - t.owed + t.sent - t.received) desc, pr.display_name;
$$;

-- Dépenses et remboursements, avec noms et parts.
create or replace function public.list_expenses(p_book_id uuid)
returns table (
  id uuid, title text, amount_cents bigint, category public.expense_category, spent_on date,
  split_mode text, paid_by uuid, payer_name text, created_at timestamptz, shares jsonb
)
language sql stable security definer set search_path = ''
as $$
  select x.id, x.title, x.amount_cents, x.category, x.spent_on, x.split_mode, x.paid_by, p.display_name,
    x.created_at,
    coalesce((select jsonb_agg(jsonb_build_object('userId', s.user_id, 'amountCents', s.amount_cents) order by s.user_id)
              from public.expense_shares s where s.expense_id = x.id), '[]'::jsonb)
  from public.expenses x
  join public.profiles p on p.id = x.paid_by
  where x.book_id = p_book_id and public.is_event_participant(public.book_event_id(p_book_id))
  order by x.spent_on desc, x.created_at desc;
$$;

create or replace function public.list_settlements(p_book_id uuid)
returns table (id uuid, from_user uuid, from_name text, to_user uuid, to_name text, amount_cents bigint, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.from_user, pf.display_name, s.to_user, pt.display_name, s.amount_cents, s.created_at
  from public.expense_settlements s
  join public.profiles pf on pf.id = s.from_user
  join public.profiles pt on pt.id = s.to_user
  where s.book_id = p_book_id and public.is_event_participant(public.book_event_id(p_book_id))
  order by s.created_at desc;
$$;

grant execute on function public.create_expense_book(uuid, text) to authenticated;
grant execute on function public.add_expense(uuid, text, bigint, uuid, uuid[], bigint[], public.expense_category, date) to authenticated;
grant execute on function public.update_expense(uuid, text, bigint, uuid, uuid[], bigint[], public.expense_category, date) to authenticated;
grant execute on function public.delete_expense(uuid) to authenticated;
grant execute on function public.add_settlement(uuid, uuid, uuid, bigint) to authenticated;
grant execute on function public.delete_settlement(uuid) to authenticated;
grant execute on function public.get_expense_book(uuid) to authenticated;
grant execute on function public.get_expense_balances(uuid) to authenticated;
grant execute on function public.list_expenses(uuid) to authenticated;
grant execute on function public.list_settlements(uuid) to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
