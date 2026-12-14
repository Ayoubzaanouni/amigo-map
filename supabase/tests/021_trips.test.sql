begin;
\ir _helpers.psql

select plan(23);

select tests.create_user('walker') as w_id \gset
select tests.create_user('friend') as f_id \gset
select tests.create_user('stranger') as s_id \gset

select tests.authenticate_as(:'w_id');
select public.send_friend_request(:'f_id');
select tests.authenticate_as(:'f_id');
select public.respond_friend_request(:'w_id', true);

-- ===== Démarrage ==============================================================
select tests.authenticate_as(:'w_id');
select throws_ok(format('select public.start_trip('' '', 48.85, 2.35, 20, array[%L]::uuid[])', :'f_id'), '22023', null, 'destination obligatoire');
select throws_ok(format('select public.start_trip(''Maison'', 48.85, 2.35, 2, array[%L]::uuid[])', :'f_id'), '22023', null, 'durée minimale de 5 min');
select throws_ok(format('select public.start_trip(''Maison'', 48.85, 2.35, 20, array[%L]::uuid[])', :'s_id'), '42501', null, 'pas de trajet partagé avec un inconnu');

-- Destination : ~1,1 km au nord du départ.
select public.start_trip('Maison', 48.8666, 2.3522, 20, array[:'f_id']::uuid[]) as trip_id \gset
select throws_ok(format('select public.start_trip(''Bureau'', 48.85, 2.35, 20, array[%L]::uuid[])', :'f_id'), '23505', null, 'un seul trajet à la fois');
select ok(public.update_live_position(48.8566, 2.3522), 'la position est envoyée pendant le trajet');
select is((select round(remaining_m)::int from public.list_trips() where id = :'trip_id'), 1112, 'distance restante calculée');

select tests.authenticate_as(:'f_id');
select is((select count(*)::int from public.notifications where type = 'location_share_started'), 0, 'pas de notification générique de partage');
select ok(exists(select 1 from public.notifications where type = 'trip' and title like '% est en route' and body like 'Destination : Maison. Arrivée prévue vers %'), 'le destinataire est prévenu du départ');
select is((select destination_label from public.list_trips() where id = :'trip_id'), 'Maison', 'le destinataire voit le trajet');
select ok(exists(select 1 from public.get_visible_live_positions() where user_id = :'w_id'), 'et la position en direct');

select tests.authenticate_as(:'s_id');
select is((select count(*)::int from public.list_trips()), 0, 'un inconnu ne voit pas le trajet');
select is((select count(*)::int from public.trips), 0, 'ni la table (RLS)');
select throws_ok(format('select public.finish_trip(%L, true)', :'trip_id'), 'P0002', null, 'ni ne peut le terminer');

-- ===== Retard =================================================================
select tests.clear_authentication();
update public.trips set expected_arrival_at = now() - interval '15 minutes' where id = :'trip_id';
select public.check_trips();
select public.check_trips();
select tests.authenticate_as(:'f_id');
select is((select count(*)::int from public.notifications where type = 'trip' and title like '% n''est pas encore arrivé·e'), 1, 'une alerte de retard, une seule fois');
select ok(exists(select 1 from public.notifications where type = 'trip' and body like '%Encore 1.1 km à vol d''oiseau%'), 'avec la distance restante');
select tests.authenticate_as(:'w_id');
select ok(exists(select 1 from public.notifications where type = 'trip' and title = 'Tout va bien ?'), 'la personne en route est relancée');

select public.extend_trip(:'trip_id', 15);
select ok((select expected_arrival_at > now() + interval '14 minutes' from public.trips where id = :'trip_id'), 'prolonger repousse l''arrivée prévue');
select is((select late_notified_at from public.trips where id = :'trip_id'), null, 'et réarme l''alerte de retard');

-- ===== Arrivée automatique ====================================================
select public.update_live_position(48.8660, 2.3522, 10, null, null, now());
select isnt((select arrived_at from public.trips where id = :'trip_id'), null, 'arrivée détectée à moins de 150 m');
select tests.clear_authentication();
select ok((select stopped_at is not null from public.location_shares s join public.trips t on t.share_id = s.id where t.id = :'trip_id'), 'le partage s''arrête');
select tests.authenticate_as(:'f_id');
select ok(exists(select 1 from public.notifications where type = 'trip' and title like '% est bien arrivé·e'), 'le destinataire est rassuré');
select is((select count(*)::int from public.notifications where type = 'location_share_ended'), 0, 'sans notification générique de fin');

-- ===== Annulation via l'arrêt du partage ======================================
select tests.authenticate_as(:'w_id');
select public.start_trip('Gare', 48.84, 2.37, 30, array[:'f_id']::uuid[]) as trip2 \gset
select public.stop_location_share((select share_id from public.trips where id = :'trip2'));
select isnt((select cancelled_at from public.trips where id = :'trip2'), null, 'arrêter le partage annule le trajet');

select * from finish();
rollback;
