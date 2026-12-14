begin;
\ir _helpers.psql

select plan(31);

select tests.create_user('walker') as w_id \gset
select tests.create_user('friend') as f_id \gset
select tests.create_user('stranger') as s_id \gset

select tests.authenticate_as(:'w_id');
select public.send_friend_request(:'f_id');
select tests.authenticate_as(:'f_id');
select public.respond_friend_request(:'w_id', true);

-- ===== Désactivé par défaut ===================================================
select tests.authenticate_as(:'w_id');
select is(public.record_location_history(48.8566, 2.3522, 10, now() - interval '50 minutes'), false, 'rien n''est enregistré sans activation');
select is((select count(*)::int from public.location_history), 0, 'historique vide');
select public.start_location_share(array[:'f_id']::uuid[], null, 180);
select public.update_live_position(48.8566, 2.3522, 10, null, null, now() - interval '55 minutes');
select is((select count(*)::int from public.location_history), 0, 'un partage n''enregistre rien non plus');

-- ===== Réglages ===============================================================
select throws_ok($$select public.set_location_history(true, 3)$$, '22023', null, 'durée libre refusée');
select lives_ok($$select public.set_location_history(true, 7)$$, 'historique activé pour 7 jours');
select is(
  (select row(retention_days, share_trail)::text from public.location_history_settings),
  '(7,f)', 'parcours non partagé par défaut'
);

-- ===== Enregistrement et fusion ===============================================
select ok(public.record_location_history(48.8566, 2.3522, 10, now() - interval '50 minutes'), 'point enregistré');
select public.record_location_history(48.8568, 2.3523, 12, now() - interval '46 minutes');
select is((select count(*)::int from public.location_history), 1, 'point à moins de 100 m fusionné');
select is(
  (select left_at from public.location_history),
  now() - interval '46 minutes', 'l''heure de départ avance'
);
select public.record_location_history(48.8600, 2.3600, 10, now() - interval '40 minutes');
select is((select count(*)::int from public.location_history), 2, 'déplacement : nouveau point');
select public.record_location_history(48.9000, 2.4000, 500, now() - interval '39 minutes');
select is((select count(*)::int from public.location_history), 2, 'position imprécise ignorée');
select public.record_location_history(48.8601, 2.3601, 10, now() - interval '45 minutes');
select is((select count(*)::int from public.location_history), 2, 'position plus ancienne ignorée');
select public.record_location_history(48.8601, 2.3601, 10, now() - interval '5 minutes');
select is((select count(*)::int from public.location_history), 3, 'même lieu après 30 min d''écart : nouveau passage');
select throws_ok(
  $$select public.record_location_history(48.8, 2.3, 10, now() - interval '2 hours')$$,
  '22023', null, 'horodatage trop ancien refusé'
);

-- Pendant un partage, la position en direct alimente l'historique.
select public.update_live_position(48.8700, 2.3700, 10, null, null, now() - interval '2 minutes');
select is((select count(*)::int from public.location_history), 4, 'position en direct enregistrée');

-- ===== Lecture ================================================================
select is(
  (select count(*)::int from public.list_location_history(:'w_id', now() - interval '1 day', now())),
  4, 'la personne lit tout son historique'
);
select is(
  (select count(*)::int from public.list_location_history(:'w_id', now() - interval '1 day', now() - interval '42 minutes')),
  1, 'filtre par période'
);

select tests.authenticate_as(:'f_id');
select is((select count(*)::int from public.location_history), 0, 'la table n''est pas lisible par les autres');
select is((select count(*)::int from public.location_history_settings), 0, 'les réglages non plus');
select throws_ok(
  format('select * from public.list_location_history(%L, now() - interval ''1 day'', now())', :'w_id'),
  '42501', null, 'parcours non partagé : refusé'
);
select is((select trail_visible from public.get_visible_live_positions() where user_id = :'w_id'), false, 'parcours signalé comme non consultable');

-- Parcours partagé : visible depuis le début du partage seulement.
select tests.authenticate_as(:'w_id');
select public.set_location_history(true, 7, true);
select tests.clear_authentication();
update public.location_shares set started_at = now() - interval '42 minutes' where owner_id = :'w_id';
select tests.authenticate_as(:'f_id');
select is((select trail_visible from public.get_visible_live_positions() where user_id = :'w_id'), true, 'parcours consultable');
select is(
  (select count(*)::int from public.list_location_history(:'w_id', now() - interval '1 day', now())),
  3, 'seulement les points depuis le début du partage'
);

select tests.authenticate_as(:'s_id');
select throws_ok(
  format('select * from public.list_location_history(%L, now() - interval ''1 day'', now())', :'w_id'),
  '42501', null, 'un inconnu ne voit pas le parcours'
);

-- Bulle : plus de parcours pour les proches.
select tests.authenticate_as(:'w_id');
select public.start_bubble(48.87, 2.37, 3000, 1);
select tests.authenticate_as(:'f_id');
select throws_ok(
  format('select * from public.list_location_history(%L, now() - interval ''1 day'', now())', :'w_id'),
  '42501', null, 'pas de parcours pendant une bulle'
);
select tests.authenticate_as(:'w_id');
select public.stop_bubble();

-- ===== Rétention et effacement ================================================
select tests.clear_authentication();
update public.location_history set arrived_at = now() - interval '3 days', left_at = now() - interval '3 days'
where user_id = :'w_id' and id = (select min(id) from public.location_history where user_id = :'w_id');
select public.purge_location_history();
select is((select count(*)::int from public.location_history where user_id = :'w_id'), 4, 'conservé 7 jours');
select tests.authenticate_as(:'w_id');
select public.set_location_history(true, 1, true);
select is((select count(*)::int from public.location_history), 3, 'durée raccourcie : points anciens effacés');

select public.clear_location_history();
select is((select count(*)::int from public.location_history), 0, 'historique effacé');
select ok((select exists (select 1 from public.location_history_settings)), 'l''historique reste activé');

select public.record_location_history(48.8566, 2.3522, 10, now() - interval '1 minute');
select public.set_location_history(false);
select is((select count(*)::int from public.location_history), 0, 'désactiver efface l''historique');
select is((select count(*)::int from public.location_history_settings), 0, 'et les réglages');

select * from finish();
rollback;
