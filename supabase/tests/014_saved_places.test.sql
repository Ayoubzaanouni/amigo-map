begin;
\ir _helpers.psql

select plan(16);

select tests.create_user('alice') as a_id \gset
select tests.create_user('bruno') as b_id \gset
select tests.create_user('stranger') as s_id \gset

select tests.authenticate_as(:'a_id');
select public.send_friend_request(:'b_id');
select tests.authenticate_as(:'b_id');
select public.respond_friend_request(:'a_id', true);

-- ===== Lieux ==================================================================
select tests.authenticate_as(:'a_id');
select throws_ok(format('select public.save_place(''Maison'', 48.85, 2.35, 150, ''🏠'', array[%L]::uuid[])', :'s_id'), '42501', null, 'pas d''alerte vers un inconnu');
select throws_ok('select public.save_place(''Maison'', 48.85, 2.35, 10)', '23514', null, 'rayon trop petit refusé');
select public.save_place('Maison', 48.85, 2.35, 150, '🏠', array[:'b_id']::uuid[]) as place \gset
select is((select recipient_names from public.list_my_places() where id = :'place'), array[(select display_name from public.profiles where id = :'b_id')], 'lieu enregistré avec son destinataire');

select tests.authenticate_as(:'b_id');
select is((select count(*)::int from public.saved_places), 0, 'le destinataire ne voit pas les coordonnées du lieu');
select is((select place_name from public.list_place_alerts_for_me()), 'Maison', 'le destinataire sait qui le prévient et pour quel lieu');
select throws_ok(format('select public.report_place_event(%L, ''enter'')', :'place'), 'P0002', null, 'seul le propriétaire signale un événement');

-- ===== Événements =============================================================
select tests.authenticate_as(:'a_id');
select is(public.report_place_event(:'place', 'enter'), 1, 'arrivée signalée à 1 personne');
select is(public.report_place_event(:'place', 'enter'), 0, 'doublon ignoré (anti-rafale)');
select is(public.report_place_event(:'place', 'exit'), 1, 'départ signalé');
select throws_ok(format('select public.report_place_event(%L, ''teleport'')', :'place'), '22023', null, 'événement inconnu refusé');

select tests.authenticate_as(:'b_id');
select ok(exists(select 1 from public.notifications where type = 'place_arrival' and body like '%vient d''arriver à « Maison »%'), 'bruno est prévenu de l''arrivée');
select ok(exists(select 1 from public.notifications where type = 'place_departure'), 'bruno est prévenu du départ');

-- Bruno ne veut plus être prévenu.
select public.mute_place_alert(:'place');
select is((select count(*)::int from public.list_place_alerts_for_me()), 0, 'un destinataire peut se désabonner');
select tests.authenticate_as(:'a_id');
select is(public.report_place_event(:'place', 'enter'), 0, 'plus personne à prévenir');

-- ===== Modification / suppression =============================================
select lives_ok(format('select public.save_place(''Appart'', 48.86, 2.36, 200, ''🏠'', ''{}''::uuid[], %L)', :'place'), 'modification du lieu');
select lives_ok(format('select public.delete_place(%L)', :'place'), 'suppression du lieu');

select * from finish();
rollback;
