-- =============================================================================
-- Alerte SOS et contacts d'urgence.
--
--  - Chacun choisit jusqu'à 10 contacts d'urgence parmi ses amis ou
--    co-membres. Aucun contact par défaut.
--  - trigger_sos : alerte avec la position précise envoyée aux contacts
--    (notification « sos » toujours poussée, priorité haute). L'app démarre
--    ensuite un partage de position en direct d'1 h avec ces contacts.
--  - Une seule alerte active par personne ; « Je vais bien » la termine et
--    prévient les contacts. Les alertes expirent après 24 h et sont effacées
--    7 jours après leur fin.
--  - Amigo n'appelle PAS les secours : l'écran SOS propose d'appeler le 112.
-- =============================================================================

alter type public.notification_type add value if not exists 'sos';
alter type public.notification_type add value if not exists 'sos_resolved';
alter type public.notification_type add value if not exists 'emergency_contact_added';

create table public.emergency_contacts (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  contact_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, contact_id),
  constraint emergency_contacts_distinct check (owner_id <> contact_id)
);

create index emergency_contacts_contact_idx on public.emergency_contacts (contact_id);

create table public.sos_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  lat double precision constraint sos_alerts_lat check (lat is null or lat between -90 and 90),
  lng double precision constraint sos_alerts_lng check (lng is null or lng between -180 and 180),
  accuracy_m real,
  message text constraint sos_alerts_message check (message is null or char_length(message) <= 200),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint sos_alerts_coords check ((lat is null) = (lng is null))
);

-- Une seule alerte active à la fois.
create unique index sos_alerts_one_active_idx on public.sos_alerts (user_id) where resolved_at is null;

-- Destinataires figés au déclenchement (un contact retiré ensuite garde l'accès à cette alerte).
create table public.sos_alert_recipients (
  alert_id uuid not null references public.sos_alerts (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  primary key (alert_id, recipient_id)
);

create index sos_alert_recipients_recipient_idx on public.sos_alert_recipients (recipient_id);

alter table public.emergency_contacts enable row level security;
alter table public.sos_alerts enable row level security;
alter table public.sos_alert_recipients enable row level security;
revoke all on public.emergency_contacts, public.sos_alerts, public.sos_alert_recipients from anon, authenticated;
grant select on public.emergency_contacts, public.sos_alerts, public.sos_alert_recipients to authenticated;

create or replace function public.is_sos_recipient(p_alert_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.sos_alert_recipients r where r.alert_id = p_alert_id and r.recipient_id = auth.uid()
  );
$$;

create policy "emergency_contacts: propriétaire et contact"
  on public.emergency_contacts for select to authenticated
  using (owner_id = auth.uid() or contact_id = auth.uid());
create policy "sos_alerts: auteur et destinataires"
  on public.sos_alerts for select to authenticated
  using (user_id = auth.uid() or public.is_sos_recipient(id));
create policy "sos_alert_recipients: auteur et destinataire"
  on public.sos_alert_recipients for select to authenticated
  using (
    recipient_id = auth.uid()
    or exists (select 1 from public.sos_alerts a where a.id = alert_id and a.user_id = auth.uid())
  );

-- -----------------------------------------------------------------------------
-- Contacts d'urgence.
-- -----------------------------------------------------------------------------
create or replace function public.add_emergency_contact(p_contact_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  person text;
begin
  if me is null or p_contact_id = me or not public.are_connected(me, p_contact_id)
     or public.is_blocked_between(me, p_contact_id) then
    raise exception 'emergency contacts must be friends or group members' using errcode = '42501';
  end if;
  if (select count(*) from public.emergency_contacts where owner_id = me) >= 10 then
    raise exception 'at most 10 emergency contacts' using errcode = '23514';
  end if;
  insert into public.emergency_contacts (owner_id, contact_id) values (me, p_contact_id)
  on conflict do nothing;
  if found then
    select display_name into person from public.profiles where id = me;
    perform private.notify(p_contact_id, 'emergency_contact_added', 'Contact d''urgence',
      person || ' vous a choisi·e comme contact d''urgence : vous serez prévenu·e s''il déclenche une alerte SOS.',
      jsonb_build_object('route', 'safety'));
  end if;
end;
$$;

create or replace function public.remove_emergency_contact(p_contact_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.emergency_contacts where owner_id = auth.uid() and contact_id = p_contact_id;
$$;

-- Se retirer de la liste de quelqu'un (on ne peut pas être contact contre son gré).
create or replace function public.leave_emergency_contacts(p_owner_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.emergency_contacts where owner_id = p_owner_id and contact_id = auth.uid();
$$;

-- direction : 'mine' (mes contacts) | 'of' (personnes dont je suis le contact).
create or replace function public.list_emergency_contacts()
returns table (direction text, user_id uuid, display_name text, username text, avatar_path text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select 'mine', p.id, p.display_name, p.username::text, p.avatar_path, c.created_at
  from public.emergency_contacts c join public.profiles p on p.id = c.contact_id
  where c.owner_id = auth.uid()
  union all
  select 'of', p.id, p.display_name, p.username::text, p.avatar_path, c.created_at
  from public.emergency_contacts c join public.profiles p on p.id = c.owner_id
  where c.contact_id = auth.uid()
  order by 1, 3;
$$;

-- -----------------------------------------------------------------------------
-- Alerte.
-- -----------------------------------------------------------------------------
create or replace function public.trigger_sos(
  p_lat double precision default null,
  p_lng double precision default null,
  p_accuracy_m real default null,
  p_message text default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_id uuid;
  person text;
  recipient uuid;
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if not exists (select 1 from public.emergency_contacts where owner_id = me) then
    raise exception 'no emergency contact' using errcode = '22023';
  end if;

  -- Alerte déjà en cours : on met à jour la position et on renvoie la même.
  select id into v_id from public.sos_alerts where user_id = me and resolved_at is null;
  if v_id is not null then
    update public.sos_alerts set lat = coalesce(p_lat, lat), lng = coalesce(p_lng, lng),
      accuracy_m = coalesce(p_accuracy_m, accuracy_m)
    where id = v_id;
    return v_id;
  end if;

  insert into public.sos_alerts (user_id, lat, lng, accuracy_m, message)
  values (me, p_lat, p_lng, p_accuracy_m, nullif(btrim(p_message), ''))
  returning id into v_id;
  insert into public.sos_alert_recipients (alert_id, recipient_id)
  select v_id, c.contact_id from public.emergency_contacts c
  where c.owner_id = me and not public.is_blocked_between(me, c.contact_id);

  select display_name into person from public.profiles where id = me;
  for recipient in select r.recipient_id from public.sos_alert_recipients r where r.alert_id = v_id loop
    perform private.notify(recipient, 'sos', '🆘 Alerte SOS de ' || person,
      person || ' a besoin d''aide' || case when p_lat is not null then '. Touchez pour voir sa position.' else '.' end,
      jsonb_build_object('sosId', v_id));
  end loop;
  return v_id;
end;
$$;

create or replace function public.resolve_sos()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_id uuid;
  person text;
  recipient uuid;
begin
  update public.sos_alerts set resolved_at = now()
  where user_id = me and resolved_at is null
  returning id into v_id;
  if v_id is null then
    return;
  end if;
  select display_name into person from public.profiles where id = me;
  for recipient in select r.recipient_id from public.sos_alert_recipients r where r.alert_id = v_id loop
    perform private.notify(recipient, 'sos_resolved', person || ' va bien',
      'L''alerte SOS de ' || person || ' est terminée.', jsonb_build_object('sosId', v_id));
  end loop;
end;
$$;

-- Alertes visibles : la mienne (active) et celles reçues (actives ou terminées depuis moins de 24 h).
create or replace function public.list_sos_alerts()
returns table (
  id uuid, user_id uuid, display_name text, avatar_path text,
  lat double precision, lng double precision, accuracy_m real, message text,
  created_at timestamptz, resolved_at timestamptz, is_mine boolean
)
language sql stable security definer set search_path = ''
as $$
  select a.id, a.user_id, p.display_name, p.avatar_path, a.lat, a.lng, a.accuracy_m, a.message,
    a.created_at, a.resolved_at, a.user_id = auth.uid()
  from public.sos_alerts a join public.profiles p on p.id = a.user_id
  where (a.user_id = auth.uid() and a.resolved_at is null)
     or (public.is_sos_recipient(a.id) and (a.resolved_at is null or a.resolved_at > now() - interval '24 hours'))
  order by a.resolved_at is not null, a.created_at desc;
$$;

create or replace function public.purge_sos_alerts()
returns void
language sql security definer set search_path = ''
as $$
  update public.sos_alerts set resolved_at = now()
  where resolved_at is null and created_at < now() - interval '24 hours';
  delete from public.sos_alerts where resolved_at < now() - interval '7 days';
$$;

revoke execute on function public.purge_sos_alerts() from public, anon, authenticated;
select cron.schedule('purge-sos-alerts', '23 * * * *', 'select public.purge_sos_alerts()');

grant execute on function public.add_emergency_contact(uuid) to authenticated;
grant execute on function public.remove_emergency_contact(uuid) to authenticated;
grant execute on function public.leave_emergency_contacts(uuid) to authenticated;
grant execute on function public.list_emergency_contacts() to authenticated;
grant execute on function public.trigger_sos(double precision, double precision, real, text) to authenticated;
grant execute on function public.resolve_sos() to authenticated;
grant execute on function public.list_sos_alerts() to authenticated;
grant execute on function public.is_sos_recipient(uuid) to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
