-- =============================================================================
-- Statut temporaire (« 🍻 Dispo pour un verre » jusqu'à ce soir…).
--
--  - Un statut par personne, avec une date de fin (5 min à 7 jours).
--  - Visible par ses relations (amis et membres d'un groupe commun, hors
--    blocage) via list_statuses ; la table n'est lisible que par son auteur.
--  - Option « prévenir mes amis » : notification aux amis (pas aux simples
--    co-membres), au plus une toutes les 3 heures.
--  - Les statuts expirés sont purgés chaque heure.
-- =============================================================================

alter type public.notification_type add value if not exists 'friend_status';

create table public.user_statuses (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  emoji text not null constraint user_statuses_emoji check (char_length(emoji) between 1 and 16),
  text text constraint user_statuses_text check (text is null or char_length(btrim(text)) between 1 and 80),
  expires_at timestamptz not null,
  updated_at timestamptz not null default now(),
  last_notified_at timestamptz
);

alter table public.user_statuses enable row level security;
revoke all on public.user_statuses from anon, authenticated;
grant select on public.user_statuses to authenticated;

create policy "user_statuses: son propre statut"
  on public.user_statuses for select to authenticated
  using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Publier son statut. Renvoie le nombre d'amis prévenus.
-- -----------------------------------------------------------------------------
create or replace function public.set_my_status(
  p_emoji text,
  p_text text,
  p_expires_at timestamptz,
  p_notify_friends boolean default false
)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  emoji text := btrim(p_emoji);
  label text := nullif(btrim(p_text), '');
  last_notified timestamptz;
  person text;
  friend uuid;
  notified integer := 0;
begin
  if emoji is null or char_length(emoji) not between 1 and 16 then
    raise exception 'invalid emoji' using errcode = '22023';
  end if;
  if label is not null and char_length(label) > 80 then
    raise exception 'status too long' using errcode = '22023';
  end if;
  if p_expires_at is null or p_expires_at < now() + interval '4 minutes'
     or p_expires_at > now() + interval '7 days 1 minute' then
    raise exception 'invalid expiry' using errcode = '22023';
  end if;

  select last_notified_at into last_notified from public.user_statuses where user_id = me;

  insert into public.user_statuses (user_id, emoji, text, expires_at, updated_at)
  values (me, emoji, label, p_expires_at, now())
  on conflict (user_id) do update set
    emoji = excluded.emoji, text = excluded.text, expires_at = excluded.expires_at, updated_at = now();

  if coalesce(p_notify_friends, false)
     and (last_notified is null or last_notified < now() - interval '3 hours') then
    select display_name into person from public.profiles where id = me;
    for friend in
      select case when f.user_a = me then f.user_b else f.user_a end
      from public.friendships f
      where (f.user_a = me or f.user_b = me) and f.status = 'accepted'
    loop
      if not public.is_blocked_between(me, friend) then
        perform private.notify(friend, 'friend_status', person,
          emoji || coalesce(' ' || label, ''),
          jsonb_build_object('route', 'status', 'userId', me));
        notified := notified + 1;
      end if;
    end loop;
    update public.user_statuses set last_notified_at = now() where user_id = me;
  end if;
  return notified;
end;
$$;

create or replace function public.clear_my_status()
returns void
language sql security definer set search_path = ''
as $$
  delete from public.user_statuses where user_id = auth.uid();
$$;

-- Statuts en cours de ses relations (hors soi).
create or replace function public.list_statuses()
returns table (
  user_id uuid, username text, display_name text, avatar_path text,
  emoji text, text text, expires_at timestamptz, updated_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select s.user_id, p.username::text, p.display_name, p.avatar_path,
    s.emoji, s.text, s.expires_at, s.updated_at
  from public.user_statuses s
  join public.profiles p on p.id = s.user_id
  where s.expires_at > now()
    and s.user_id <> auth.uid()
    and public.are_connected(auth.uid(), s.user_id)
  order by s.updated_at desc;
$$;

create or replace function public.purge_expired_statuses()
returns void
language sql security definer set search_path = ''
as $$
  delete from public.user_statuses where expires_at < now();
$$;

revoke execute on function public.purge_expired_statuses() from public, anon, authenticated;
select cron.schedule('purge-expired-statuses', '23 * * * *', 'select public.purge_expired_statuses()');

grant execute on function public.set_my_status(text, text, timestamptz, boolean) to authenticated;
grant execute on function public.clear_my_status() to authenticated;
grant execute on function public.list_statuses() to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_username_available(text) to anon;
