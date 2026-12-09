begin;
\ir _helpers.psql

select plan(26);

select tests.create_user('owner') as owner_id \gset
select tests.create_user('friend_precise') as precise_id \gset
select tests.create_user('friend_city') as city_id \gset
select tests.create_user('group_mate') as mate_id \gset
select tests.create_user('stranger') as stranger_id \gset

-- Le propriétaire et ses camarades partagent un groupe.
select tests.authenticate_as(:'owner_id');
select public.create_group('Groupe test') as group_id \gset
select public.invite_to_group(:'group_id', :'mate_id') as inv1 \gset
select public.invite_to_group(:'group_id', :'city_id') as inv2 \gset
select tests.authenticate_as(:'mate_id');
select public.respond_to_group_invitation(:'inv1', true);
select tests.authenticate_as(:'city_id');
select public.respond_to_group_invitation(:'inv2', true);

-- Le propriétaire déclare une adresse précise.
select tests.authenticate_as(:'owner_id');
select lives_ok(
  $$insert into public.locations (user_id, city, country, country_code, city_lat, city_lng, address_line, precise_lat, precise_lng)
    values (auth.uid(), 'Lyon', 'France', 'FR', 45.764, 4.8357, '1 Place Bellecour', 45.7578, 4.832)$$,
  'le propriétaire enregistre sa localisation'
);
select throws_ok(
  format($$insert into public.locations (user_id, city, country, city_lat, city_lng) values (%L, 'X', 'Y', 0, 0)$$, :'stranger_id'),
  '42501', null, 'impossible d''écrire la localisation d''un autre'
);
select throws_ok(
  $$update public.locations set precise_lat = 1, precise_lng = null where user_id = auth.uid()$$,
  '23514', null, 'des coordonnées précises incomplètes sont refusées'
);

-- ===== Privé par défaut =======================================================
select tests.authenticate_as(:'mate_id');
select is((select count(*)::int from public.locations where user_id = :'owner_id'), 0, 'la table locations n''est jamais lisible par un autre');
select is((select count(*)::int from public.get_visible_locations() where user_id = :'owner_id'), 0, 'même groupe sans autorisation : aucune localisation');
select is(public.location_access_level(:'owner_id'), 'none', 'niveau d''accès : aucun');

select tests.authenticate_as(:'stranger_id');
select is((select count(*)::int from public.get_visible_locations() where user_id = :'owner_id'), 0, 'un inconnu ne voit rien');

-- ===== Autorisations explicites ===============================================
select tests.authenticate_as(:'owner_id');
insert into public.location_grants (owner_id, grantee_user_id, precision_level) values (auth.uid(), :'precise_id', 'precise');
insert into public.location_grants (owner_id, grantee_user_id, precision_level) values (auth.uid(), :'city_id', 'city');
select is((select count(*)::int from public.list_my_location_grants()), 2, 'le propriétaire voit ses autorisations');
select throws_ok(
  format($$insert into public.location_grants (owner_id, grantee_user_id) values (%L, %L)$$, :'stranger_id', :'owner_id'),
  '42501', null, 'impossible de créer une autorisation au nom d''un autre'
);
select tests.authenticate_as(:'stranger_id');
select throws_ok(
  format($$insert into public.location_grants (owner_id, grantee_group_id) values (auth.uid(), %L)$$, :'group_id'),
  '42501', null, 'impossible d''autoriser un groupe dont on n''est pas membre'
);

-- Autorisation « précise ».
select tests.authenticate_as(:'precise_id');
select is((select precision_level::text from public.get_visible_locations() where user_id = :'owner_id'), 'precise', 'autorisation précise : niveau précis');
select is((select lat from public.get_visible_locations() where user_id = :'owner_id'), 45.7578::float8, 'autorisation précise : coordonnées exactes');
select is((select address_line from public.get_visible_locations() where user_id = :'owner_id'), '1 Place Bellecour', 'autorisation précise : adresse');

-- Autorisation « ville » : jamais de coordonnées précises.
select tests.authenticate_as(:'city_id');
select is((select precision_level::text from public.get_visible_locations() where user_id = :'owner_id'), 'city', 'autorisation ville : niveau ville');
select is((select lat from public.get_visible_locations() where user_id = :'owner_id'), 45.764::float8, 'autorisation ville : centre de la ville');
select is((select address_line from public.get_visible_locations() where user_id = :'owner_id'), null, 'autorisation ville : pas d''adresse');
select is(
  (select count(*)::int from public.get_visible_locations() where user_id = :'owner_id' and lat = 45.7578),
  0,
  'autorisation ville : les coordonnées précises n''apparaissent nulle part'
);
select is((select count(*)::int from public.locations where user_id = :'owner_id'), 0, 'autorisation ville : table brute toujours inaccessible');

-- ===== Autorisation de groupe =================================================
select tests.authenticate_as(:'owner_id');
insert into public.location_grants (owner_id, grantee_group_id, precision_level) values (auth.uid(), :'group_id', 'city');
select tests.authenticate_as(:'mate_id');
select is((select city from public.get_visible_locations() where user_id = :'owner_id'), 'Lyon', 'autorisation de groupe : le membre voit la ville');
select is((select count(*)::int from public.get_visible_locations(:'group_id') where user_id = :'owner_id'), 1, 'le filtre par groupe inclut le membre');
select is(
  (select shared_group_ids from public.get_visible_locations() where user_id = :'owner_id'),
  array[:'group_id'::uuid],
  'les groupes communs sont renvoyés (couleurs sur la carte)'
);

-- Le maximum des autorisations s'applique (ville par le groupe + précis direct).
select tests.authenticate_as(:'owner_id');
update public.location_grants set precision_level = 'precise' where grantee_user_id = :'city_id';
select tests.authenticate_as(:'city_id');
select is((select precision_level::text from public.get_visible_locations() where user_id = :'owner_id'), 'precise', 'la plus haute autorisation s''applique');

-- Quitter le groupe coupe l'accès accordé par le groupe.
select tests.authenticate_as(:'mate_id');
select public.leave_group(:'group_id');
select is((select count(*)::int from public.get_visible_locations() where user_id = :'owner_id'), 0, 'après avoir quitté le groupe : plus d''accès');

-- Révocation immédiate.
select tests.authenticate_as(:'owner_id');
delete from public.location_grants where grantee_user_id = :'precise_id';
select tests.authenticate_as(:'precise_id');
select is((select count(*)::int from public.get_visible_locations() where user_id = :'owner_id'), 0, 'révocation : accès coupé immédiatement');

-- Le propriétaire se voit toujours lui-même.
select tests.authenticate_as(:'owner_id');
select ok((select is_me from public.get_visible_locations() where user_id = :'owner_id'), 'le propriétaire voit sa propre position');

-- Visiteur non connecté.
select tests.authenticate_as_anon();
select throws_ok('select * from public.get_visible_locations()', '42501', null, 'visiteur non connecté refusé');

select * from finish();
rollback;
