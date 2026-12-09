begin;
\ir _helpers.psql

select plan(29);

select tests.create_user('organizer') as org_id \gset
select tests.create_user('guest') as guest_id \gset
select tests.create_user('mate') as mate_id \gset
select tests.create_user('stranger') as stranger_id \gset

select tests.authenticate_as(:'org_id');
select public.send_friend_request(:'guest_id');
select public.create_group('Sorties') as group_id \gset
select public.invite_to_group(:'group_id', :'mate_id') as inv \gset
select tests.authenticate_as(:'guest_id');
select public.respond_friend_request(:'org_id', true);
select tests.authenticate_as(:'mate_id');
select public.respond_to_group_invitation(:'inv', true);
select tests.clear_authentication();
delete from public.notifications;

-- ===== Création ===============================================================
select tests.authenticate_as(:'org_id');
select throws_ok(
  format('select public.create_event(%L, now() + interval ''1 day'', p_invitee_ids => array[%L]::uuid[])', 'Resto', :'stranger_id'),
  '42501', null, 'impossible d''inviter un inconnu'
);
select throws_ok('select public.create_event(''Passé'', now() - interval ''1 day'')', '23514', null, 'une sortie doit être dans le futur');
select throws_ok('select public.create_event(''X'', now() + interval ''2 hours'', p_ends_at => now() + interval ''1 hour'')', '23514', null, 'la fin doit suivre le début');
select throws_ok('select public.create_event(''X'', now() + interval ''1 day'', p_lat => 1)', '23514', null, 'coordonnées incomplètes refusées');

select public.create_event(
  'Resto vendredi', now() + interval '3 days', 'Description', 'Chez Paul', '1 rue X', 48.85, 2.35,
  null, :'group_id', null, array[:'guest_id']::uuid[], true
) as event_id \gset
select is((select count(*)::int from public.event_invitations where event_id = :'event_id'), 2, 'invités : un ami + tout le groupe');
select is((select my_status from public.get_event(:'event_id')), 'organizer', 'l''organisateur est identifié');

-- ===== Visibilité =============================================================
select tests.authenticate_as(:'guest_id');
select is((select count(*)::int from public.events where id = :'event_id'), 1, 'un invité voit la sortie');
select is((select count(*)::int from public.list_event_participants(:'event_id')), 3, 'un invité voit les participants');
select is((select count(*)::int from public.notifications where type = 'event_invitation'), 1, 'l''invité reçoit une notification d''invitation');
select tests.authenticate_as(:'stranger_id');
select is((select count(*)::int from public.events where id = :'event_id'), 0, 'un inconnu ne voit pas la sortie');
select is((select count(*)::int from public.get_event(:'event_id')), 0, 'get_event ne révèle rien à un inconnu');
select throws_ok(format('select public.respond_to_event(%L, ''accepted'')', :'event_id'), 'P0002', null, 'un inconnu ne peut pas répondre');

-- ===== Réponses ===============================================================
select tests.authenticate_as(:'guest_id');
select lives_ok(format('select public.respond_to_event(%L, ''accepted'')', :'event_id'), 'l''invité accepte');
select throws_ok(format('select public.respond_to_event(%L, ''pending'')', :'event_id'), '22023', null, 'réponse invalide refusée');
select tests.authenticate_as(:'mate_id');
select public.respond_to_event(:'event_id', 'maybe');
select tests.authenticate_as(:'org_id');
select is((select accepted_count from public.list_my_events() where id = :'event_id'), 1, 'compteur : 1 participant');
select is((select maybe_count from public.list_my_events() where id = :'event_id'), 1, 'compteur : 1 peut-être');
select is((select count(*)::int from public.notifications where type = 'event_response'), 2, 'l''organisateur est notifié des réponses');

-- ===== Modification ===========================================================
select tests.authenticate_as(:'guest_id');
select throws_ok(format('select public.update_event(%L, ''Hack'', now() + interval ''1 day'')', :'event_id'), '42501', null, 'un invité ne peut pas modifier');
select throws_ok(format('select public.cancel_event(%L)', :'event_id'), '42501', null, 'un invité ne peut pas annuler');
select tests.authenticate_as(:'org_id');
select lives_ok(
  format('select public.update_event(%L, ''Resto samedi'', now() + interval ''4 days'', null, ''Chez Pierre'', ''2 rue Y'', 48.86, 2.36)', :'event_id'),
  'l''organisateur modifie l''horaire et le lieu'
);
select tests.authenticate_as(:'guest_id');
select matches(
  (select body from public.notifications where type = 'event_updated' order by created_at desc limit 1),
  'nouvel horaire, nouveau lieu',
  'les invités sont notifiés des changements'
);

-- ===== Rappels ================================================================
select tests.clear_authentication();
update public.events set starts_at = now() + interval '30 minutes' where id = :'event_id';
select private.run_scheduled_notifications();
select is((select count(*)::int from public.notifications where type = 'event_reminder' and data->>'eventId' = :'event_id'), 3, 'rappel envoyé à l''organisateur et aux participants (oui / peut-être)');
select private.run_scheduled_notifications();
select is((select count(*)::int from public.notifications where type = 'event_reminder' and data->>'eventId' = :'event_id'), 3, 'un rappel n''est envoyé qu''une fois');

-- ===== Annulation =============================================================
select tests.authenticate_as(:'org_id');
select lives_ok(format('select public.cancel_event(%L)', :'event_id'), 'annulation');
select tests.authenticate_as(:'mate_id');
select is((select count(*)::int from public.notifications where type = 'event_cancelled'), 1, 'les invités sont notifiés de l''annulation');
select throws_ok(format('select public.respond_to_event(%L, ''accepted'')', :'event_id'), 'P0002', null, 'impossible de répondre à une sortie annulée');

-- ===== Notifications : isolement et lecture ===================================
select is((select count(*)::int from public.notifications where user_id <> auth.uid()), 0, 'on ne voit que ses propres notifications');
select public.mark_all_notifications_read();
select is((select count(*)::int from public.notifications where read_at is null), 0, 'tout marquer comme lu');
select throws_ok(
  format('insert into public.notifications (user_id, type, title, body) values (%L, ''chat_message'', ''x'', ''y'')', :'org_id'),
  '42501', null, 'impossible de fabriquer une notification pour un autre'
);

select * from finish();
rollback;
