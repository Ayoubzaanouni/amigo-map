begin;
\ir _helpers.psql

select plan(18);

select tests.create_user('sharer') as s_id \gset
select tests.create_user('friend') as f_id \gset

select tests.authenticate_as(:'s_id');
select public.send_friend_request(:'f_id');
select tests.authenticate_as(:'f_id');
select public.respond_friend_request(:'s_id', true);

select tests.authenticate_as(:'s_id');
select public.start_location_share(array[:'f_id']::uuid[], null, 180);
select public.update_live_position(48.8566, 2.3522, 10);

-- ===== Validation =============================================================
select throws_ok($$select public.start_bubble(48.8566, 2.3522, 2000, 3)$$, '22023', null, 'rayon libre refusé');
select throws_ok($$select public.start_bubble(48.8566, 2.3522, 3000, 48)$$, '22023', null, 'durée libre refusée');

-- ===== Bulle active ===========================================================
select ok(public.start_bubble(48.8566, 2.3522, 3000, 3) > now() + interval '2 hours', 'bulle créée pour 3 h');
select tests.clear_authentication();
select ok(
  (select private.distance_m(center_lat, center_lng, 48.8566, 2.3522) <= 1500 from public.location_bubbles where user_id = :'s_id'),
  'centre décalé d''au plus la moitié du rayon'
);
select tests.authenticate_as(:'s_id');
select is((select count(*)::int from public.live_positions where user_id = :'s_id'), 1, 'la personne voit toujours sa position');

select tests.authenticate_as(:'f_id');
select is((select count(*)::int from public.live_positions), 0, 'plus de position exacte lisible (ni par Realtime)');
select is((select bubble_radius_m from public.get_visible_live_positions() where user_id = :'s_id'), 3000, 'le destinataire voit une zone de 3 km');
select isnt(
  (select lat from public.get_visible_live_positions() where user_id = :'s_id'),
  48.8566::double precision,
  'la latitude renvoyée n''est pas la position exacte'
);
select is((select accuracy_m from public.get_visible_live_positions() where user_id = :'s_id'), 3000::real, 'précision annoncée = rayon');
select is((select count(*)::int from public.location_bubbles), 0, 'la bulle d''autrui n''est pas lisible');

-- Trajet pendant une bulle : pas de distance restante pour les proches.
select tests.authenticate_as(:'s_id');
select public.start_trip('Maison', 48.87, 2.36, 30, array[:'f_id']::uuid[]) as trip_id \gset
select isnt((select remaining_m from public.list_trips() where id = :'trip_id'), null, 'la personne voit sa distance restante');
select tests.authenticate_as(:'f_id');
select is((select remaining_m from public.list_trips() where id = :'trip_id'), null, 'pas de distance restante pour les proches');
select tests.authenticate_as(:'s_id');
select public.finish_trip(:'trip_id', false);
select public.start_location_share(array[:'f_id']::uuid[], null, 180);

-- ===== Sortie de zone : la bulle éclate =======================================
select public.update_live_position(48.8600, 2.3522, 10);
select is((select count(*)::int from public.location_bubbles), 1, 'déplacement dans la zone : bulle conservée');
select public.update_live_position(48.95, 2.3522, 10);
select is((select count(*)::int from public.location_bubbles), 0, 'sortie de la zone : bulle éclatée');
select tests.authenticate_as(:'f_id');
select is((select bubble_radius_m from public.get_visible_live_positions() where user_id = :'s_id'), null, 'position exacte de nouveau visible');

-- ===== SOS : la bulle éclate ==================================================
select tests.authenticate_as(:'s_id');
select public.start_bubble(48.95, 2.3522, 10000, 1);
select public.add_emergency_contact(:'f_id');
select public.trigger_sos(48.95, 2.3522);
select is((select count(*)::int from public.location_bubbles), 0, 'un SOS éclate la bulle');

-- ===== Arrêt manuel et expiration =============================================
select public.start_bubble(48.95, 2.3522, 1000, 1);
select public.stop_bubble();
select is((select count(*)::int from public.location_bubbles), 0, 'arrêter sa bulle');
select public.start_bubble(48.95, 2.3522, 1000, 1);
select tests.clear_authentication();
update public.location_bubbles set expires_at = now() - interval '1 minute';
select tests.authenticate_as(:'f_id');
select is((select bubble_radius_m from public.get_visible_live_positions() where user_id = :'s_id'), null, 'une bulle expirée ne masque plus rien');

select * from finish();
rollback;
