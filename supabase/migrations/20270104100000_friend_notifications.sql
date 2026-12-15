-- =============================================================================
-- Notifications d'amitié.
--
--  - Demande reçue (`friend_request`) : le destinataire est prévenu, au plus une
--    fois par jour et par demandeur (annuler puis renvoyer ne relance pas).
--  - Amitié acceptée (`friend_request_accepted`) : l'autre personne est prévenue,
--    que l'acceptation vienne d'une réponse, d'une demande croisée ou d'un lien
--    d'invitation.
--  - Un refus ou une suppression ne prévient personne.
-- =============================================================================

alter type public.notification_type add value if not exists 'friend_request';
alter type public.notification_type add value if not exists 'friend_request_accepted';

create or replace function private.on_friendship()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  recipient uuid;
  person text;
begin
  if new.status = 'pending' then
    if tg_op <> 'INSERT' then
      return null;
    end if;
    actor := new.requested_by;
  elsif new.status = 'accepted' and (tg_op = 'INSERT' or old.status <> 'accepted') then
    -- Qui accepte : l'utilisateur connecté ; à défaut, celui qui n'a pas demandé.
    actor := case
      when auth.uid() in (new.user_a, new.user_b) then auth.uid()
      when new.requested_by = new.user_a then new.user_b
      else new.user_a
    end;
  else
    return null;
  end if;

  recipient := case when actor = new.user_a then new.user_b else new.user_a end;
  select display_name into person from public.profiles where id = actor;
  person := coalesce(person, 'Quelqu’un');

  if new.status = 'accepted' then
    perform private.notify(recipient, 'friend_request_accepted', 'Nouvel ami',
      person || ' et vous êtes maintenant amis',
      jsonb_build_object('route', 'friends', 'userId', actor));
  elsif not exists (
    select 1 from public.notifications n
    where n.user_id = recipient
      and n.type = 'friend_request'
      and n.data ->> 'userId' = actor::text
      and n.created_at > now() - interval '1 day'
  ) then
    perform private.notify(recipient, 'friend_request', 'Demande d’ami',
      person || ' souhaite vous ajouter en ami',
      jsonb_build_object('route', 'friends', 'userId', actor));
  end if;
  return null;
end;
$$;

create trigger friendships_notify
  after insert or update of status on public.friendships
  for each row execute function private.on_friendship();
