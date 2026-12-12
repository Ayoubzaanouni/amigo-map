begin;
\ir _helpers.psql

select plan(9);

select tests.create_user('sharer') as sharer_id \gset
select tests.create_user('friend') as friend_id \gset
select tests.create_user('stranger') as stranger_id \gset

select tests.authenticate_as(:'sharer_id');
select public.send_friend_request(:'friend_id');
select tests.authenticate_as(:'friend_id');
select public.respond_friend_request(:'sharer_id', true);

select tests.authenticate_as(:'sharer_id');
select public.start_location_share(array[:'friend_id']::uuid[], null, 60);

select ok(public.update_live_position(48.85, 2.35, 10, null, null, now(), 54::smallint, false), 'position envoyée avec la batterie');
select throws_ok('select public.update_live_position(48.85, 2.35, 10, null, null, now(), 120::smallint, false)', '22023', null, 'niveau de batterie invalide refusé');

select tests.authenticate_as(:'friend_id');
select is((select battery_level from public.get_visible_live_positions() where user_id = :'sharer_id'), 54::smallint, 'le destinataire voit le niveau de batterie');
select is((select count(*)::int from public.notifications where type = 'low_battery'), 0, 'pas d''alerte au-dessus de 15 %');

-- Passage sous 15 % hors charge : une alerte.
select tests.authenticate_as(:'sharer_id');
select public.update_live_position(48.85, 2.35, 10, null, null, now(), 14::smallint, false);
select tests.authenticate_as(:'friend_id');
select is((select count(*)::int from public.notifications where type = 'low_battery'), 1, 'alerte au passage sous 15 %');

-- Toujours sous le seuil : pas de nouvelle alerte.
select tests.authenticate_as(:'sharer_id');
select public.update_live_position(48.85, 2.35, 10, null, null, now(), 12::smallint, false);
select tests.authenticate_as(:'friend_id');
select is((select count(*)::int from public.notifications where type = 'low_battery'), 1, 'une seule alerte par descente');

-- Envoi sans batterie : la dernière valeur connue est conservée.
select tests.authenticate_as(:'sharer_id');
select public.update_live_position(48.86, 2.36);
select tests.authenticate_as(:'friend_id');
select is((select battery_level from public.get_visible_live_positions() where user_id = :'sharer_id'), 12::smallint, 'la dernière batterie connue est conservée');

-- En charge sous le seuil après être remonté : pas d'alerte.
select tests.authenticate_as(:'sharer_id');
select public.update_live_position(48.86, 2.36, 10, null, null, now(), 40::smallint, true);
select public.update_live_position(48.86, 2.36, 10, null, null, now(), 10::smallint, true);
select tests.authenticate_as(:'friend_id');
select is((select count(*)::int from public.notifications where type = 'low_battery'), 1, 'pas d''alerte pendant la charge');

select tests.authenticate_as(:'stranger_id');
select is((select count(*)::int from public.get_visible_live_positions()), 0, 'un inconnu ne voit ni position ni batterie');

select * from finish();
rollback;
