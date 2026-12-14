begin;
\ir _helpers.psql

select plan(11);

select tests.create_user('sharer') as sharer_id \gset
select tests.create_user('friend') as friend_id \gset

select tests.authenticate_as(:'sharer_id');
select public.send_friend_request(:'friend_id');
select tests.authenticate_as(:'friend_id');
select public.respond_friend_request(:'sharer_id', true);

select tests.authenticate_as(:'sharer_id');
select public.start_location_share(array[:'friend_id']::uuid[], null, 180) as share_id \gset
select public.update_live_position(48.85, 2.35, 10, null, null, now(), 9::smallint, false);

-- Le job tourne hors session (pg_cron).
select tests.clear_authentication();
select is(public.check_lost_positions(), 0, 'position récente : pas d''alerte');

-- 20 minutes sans réception.
update public.live_positions set updated_at = now() - interval '20 minutes' where user_id = :'sharer_id';
select is(public.check_lost_positions(), 1, 'coupure détectée après 15 minutes');
select is(public.check_lost_positions(), 0, 'une seule alerte par coupure');

select tests.authenticate_as(:'friend_id');
select is(
  (select body from public.notifications where type = 'location_lost' and title = 'Position perdue'),
  'Plus de position de ' || (select display_name from public.profiles where id = :'sharer_id')
    || ' depuis 20 min (téléphone éteint, sans réseau ou app fermée). Batterie à 9 % au dernier envoi.',
  'le destinataire est prévenu, avec la batterie faible'
);
select is(
  (select data ->> 'userId' from public.notifications where type = 'location_lost'),
  :'sharer_id',
  'la notification mène à la personne sur la carte'
);

select tests.authenticate_as(:'sharer_id');
select ok(exists(select 1 from public.notifications where type = 'location_lost' and data ->> 'route' = 'live-share'), 'la personne elle-même est prévenue');

-- Retour de la position : destinataires rassurés, alerte réarmée.
select public.update_live_position(48.86, 2.36, 10, null, null, now(), 40::smallint, true);
select tests.authenticate_as(:'friend_id');
select ok(exists(select 1 from public.notifications where type = 'location_lost' and title = 'Position retrouvée'), 'position retrouvée signalée');
select tests.clear_authentication();
select is((select lost_notified_at from public.live_positions where user_id = :'sharer_id'), null, 'alerte réarmée');

-- Une position plus ancienne (envoi désordonné) ne compte pas comme un retour.
update public.live_positions set lost_notified_at = now(), updated_at = now() - interval '20 minutes' where user_id = :'sharer_id';
select tests.authenticate_as(:'sharer_id');
select public.update_live_position(48.86, 2.36, 10, null, null, now() - interval '30 minutes');
select tests.authenticate_as(:'friend_id');
select is((select count(*)::int from public.notifications where title = 'Position retrouvée'), 1, 'un envoi ignoré ne signale pas de retour');

-- Partage arrêté : plus d'alerte.
select tests.authenticate_as(:'sharer_id');
select public.stop_location_share(:'share_id');
select tests.clear_authentication();
select is((select count(*)::int from public.live_positions where user_id = :'sharer_id'), 0, 'position effacée à l''arrêt');
select is(public.check_lost_positions(), 0, 'pas d''alerte sans partage actif');

select * from finish();
rollback;
