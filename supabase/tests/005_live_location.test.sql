begin;
\ir _helpers.psql

select plan(22);

select tests.create_user('sharer') as sharer_id \gset
select tests.create_user('friend') as friend_id \gset
select tests.create_user('mate') as mate_id \gset
select tests.create_user('stranger') as stranger_id \gset

-- sharer ↔ friend amis ; sharer + mate dans un groupe.
select tests.authenticate_as(:'sharer_id');
select public.send_friend_request(:'friend_id');
select public.create_group('Rando') as group_id \gset
select public.invite_to_group(:'group_id', :'mate_id') as inv \gset
select tests.authenticate_as(:'friend_id');
select public.respond_friend_request(:'sharer_id', true);
select tests.authenticate_as(:'mate_id');
select public.respond_to_group_invitation(:'inv', true);

-- ===== Démarrage ==============================================================
select tests.authenticate_as(:'sharer_id');
select throws_ok(format('select public.start_location_share(array[%L]::uuid[])', :'stranger_id'), '42501', null, 'impossible de partager avec un inconnu');
select throws_ok(format('select public.start_location_share(array[%L]::uuid[], null, 45)', :'friend_id'), '22023', null, 'durée non autorisée refusée');
select throws_ok('select public.start_location_share(''{}''::uuid[])', '22023', null, 'un partage sans destinataire est refusé');
select ok(not public.update_live_position(1, 1), 'sans partage actif, la position est refusée');
select is((select count(*)::int from public.live_positions), 0, 'aucune position stockée sans partage');

select public.start_location_share(array[:'friend_id']::uuid[], null, 15) as share_friend \gset
select public.start_location_share('{}'::uuid[], :'group_id', null) as share_group \gset
select is((select count(*)::int from public.list_my_active_shares()), 2, 'deux partages actifs');
select is(
  (select recipient_count from public.list_my_active_shares() where id = :'share_group'),
  1,
  'partage de groupe : les membres actuels (hors soi) sont destinataires'
);
select ok(public.update_live_position(48.85, 2.35, 12), 'envoi d''une position');
select ok(public.update_live_position(48.86, 2.36, 10, null, null, now() - interval '10 minutes'), 'une position plus ancienne est acceptée sans écraser');
select is((select lat from public.live_positions where user_id = :'sharer_id'), 48.85::float8, 'la position la plus récente est conservée');
select throws_ok('select public.update_live_position(1, 1, null, null, null, now() + interval ''1 day'')', '22023', null, 'date future refusée');

-- ===== Lecture ================================================================
select tests.authenticate_as(:'friend_id');
select is((select count(*)::int from public.live_positions where user_id = :'sharer_id'), 1, 'le destinataire lit la position');
select is((select display_name from public.get_visible_live_positions()), 'sharer', 'la position apparaît dans les positions visibles');
select ok((select expires_at from public.get_visible_live_positions()) is not null, 'l''heure d''expiration est connue');
select ok(not public.update_live_position(1, 1), 'un destinataire sans partage propre ne publie pas de position');

select tests.authenticate_as(:'mate_id');
select is((select count(*)::int from public.get_visible_live_positions()), 1, 'le membre du groupe voit la position');
select is((select expires_at from public.get_visible_live_positions()), null, 'partage jusqu''à arrêt manuel : pas d''expiration');

select tests.authenticate_as(:'stranger_id');
select is((select count(*)::int from public.live_positions), 0, 'un inconnu ne voit aucune position');

-- ===== Expiration immédiate ===================================================
select tests.clear_authentication();
update public.location_shares set started_at = now() - interval '1 hour', expires_at = now() - interval '1 second'
where id = :'share_friend';
select tests.authenticate_as(:'friend_id');
select is((select count(*)::int from public.live_positions), 0, 'partage expiré : plus d''accès, sans attendre le ménage');

-- ===== Arrêt manuel ===========================================================
select tests.authenticate_as(:'sharer_id');
select lives_ok(format('select public.stop_location_share(%L)', :'share_group'), 'arrêt du partage');
select tests.clear_authentication();
select is((select count(*)::int from public.live_positions where user_id = :'sharer_id'), 0, 'dernier partage arrêté : position effacée');
select tests.authenticate_as(:'mate_id');
select is((select count(*)::int from public.get_visible_live_positions()), 0, 'après l''arrêt, le membre ne voit plus rien');

select * from finish();
rollback;
