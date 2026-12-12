begin;
\ir _helpers.psql

select plan(24);

select tests.create_user('alice') as alice_id \gset
select tests.create_user('troll') as troll_id \gset
select tests.create_user('r1') as r1_id \gset
select tests.create_user('r2') as r2_id \gset

-- Mise en place : amis, même groupe, localisation partagée, sortie commune.
select tests.authenticate_as(:'alice_id');
select public.send_friend_request(:'troll_id');
select public.send_friend_request(:'r1_id');
select public.send_friend_request(:'r2_id');
select tests.authenticate_as(:'r1_id');
select public.respond_friend_request(:'alice_id', true);
select tests.authenticate_as(:'r2_id');
select public.respond_friend_request(:'alice_id', true);
select tests.authenticate_as(:'alice_id');
select public.create_group('Club') as group_id \gset
select public.invite_to_group(:'group_id', :'troll_id') as inv \gset
select tests.authenticate_as(:'troll_id');
select public.respond_friend_request(:'alice_id', true);
select public.respond_to_group_invitation(:'inv', true);
insert into public.locations (user_id, city, country, city_lat, city_lng) values (auth.uid(), 'Nice', 'France', 43.7, 7.26);
insert into public.location_grants (owner_id, grantee_group_id, precision_level) values (auth.uid(), :'group_id', 'city');
select tests.authenticate_as(:'alice_id');
insert into public.locations (user_id, city, country, city_lat, city_lng) values (auth.uid(), 'Lyon', 'France', 45.76, 4.83);
insert into public.location_grants (owner_id, grantee_user_id, precision_level) values (auth.uid(), :'troll_id', 'city');
select public.create_event('Apéro', now() + interval '1 day', p_invitee_ids => array[:'troll_id', :'r1_id', :'r2_id']::uuid[]) as event_id \gset
select id as conv_id from public.conversations where event_id = :'event_id' \gset
select tests.authenticate_as(:'troll_id');
select public.send_message(:'conv_id', 'Message gênant') as troll_msg \gset

select tests.authenticate_as(:'alice_id');
select is((select count(*)::int from public.get_visible_locations() where username = 'troll'), 1, 'avant blocage : alice voit la ville de troll (groupe autorisé)');
select is((select count(*)::int from public.list_messages(:'conv_id') where body = 'Message gênant'), 1, 'avant blocage : le message est visible');

-- ===== Blocage ================================================================
select lives_ok(format('select public.block_user(%L)', :'troll_id'), 'alice bloque troll');
select ok(public.is_blocked_between(:'alice_id', :'troll_id'), 'le blocage est enregistré');
select ok(not public.are_friends(:'alice_id', :'troll_id'), 'l''amitié est supprimée');
select is((select count(*)::int from public.location_grants where grantee_user_id = :'troll_id'), 0, 'les autorisations directes sont supprimées');
select is((select count(*)::int from public.get_visible_locations() where username = 'troll'), 0, 'alice ne voit plus troll, même via le groupe');
select is((select count(*)::int from public.list_messages(:'conv_id') where body = 'Message gênant'), 0, 'les messages de troll sont masqués pour alice');
select is((select display_name from public.list_blocked_users()), 'troll', 'troll apparaît dans la liste des bloqués');

select tests.authenticate_as(:'troll_id');
select is(public.location_access_level(:'alice_id'), 'none', 'troll ne voit plus la localisation d''alice');
select ok(not public.are_connected(:'troll_id', :'alice_id'), 'troll n''est plus en relation avec alice (profil)');
select throws_ok(format('select public.send_friend_request(%L)', :'alice_id'), '42501', null, 'troll ne peut plus envoyer de demande d''ami');
select throws_ok(format('select public.start_location_share(array[%L]::uuid[], null, 15)', :'alice_id'), '42501', null, 'troll ne peut pas partager sa position avec alice');
select ok(not public.is_blocked_between(:'troll_id', :'r1_id'), 'le blocage ne concerne que les deux personnes');

-- Pas de notification de message envoyée à alice.
select tests.clear_authentication();
delete from public.notifications;
select tests.authenticate_as(:'troll_id');
select public.send_message(:'conv_id', 'Encore moi');
select tests.authenticate_as(:'alice_id');
select is((select count(*)::int from public.notifications where type = 'chat_message'), 0, 'aucune notification des messages de troll');

-- Une invitation « tout le groupe » ignore la personne bloquée sans échouer.
select public.create_event('Ciné', now() + interval '2 days', p_group_id => :'group_id', p_invite_whole_group => true) as event2 \gset
select is((select count(*)::int from public.event_invitations where event_id = :'event2'), 0, 'troll est ignoré dans l''invitation de groupe');

-- ===== Signalement ============================================================
select isnt(
  public.report_user(:'troll_id', 'harassment', 'Insultes répétées', :'troll_msg'),
  null,
  'alice signale un message de troll'
);
select throws_ok(format('select public.report_user(%L, ''spam'')', :'alice_id'), '22023', null, 'on ne se signale pas soi-même');
select throws_ok('select * from public.user_reports', '42501', null, 'les signalements ne sont pas lisibles par les utilisateurs');

-- Masquage automatique après 3 signalements distincts.
select tests.authenticate_as(:'r1_id');
select public.report_user(:'troll_id', 'harassment', null, :'troll_msg');
select is((select count(*)::int from public.list_messages(:'conv_id') where body = 'Message gênant'), 1, '2 signalements : le message reste visible');
select tests.authenticate_as(:'r2_id');
select public.report_user(:'troll_id', 'harassment', null, :'troll_msg');
select is((select count(*)::int from public.list_messages(:'conv_id') where body = 'Message gênant'), 0, '3 signalements : le message est masqué pour tous');
select tests.clear_authentication();
select is((select count(*)::int from public.user_reports where message_id = :'troll_msg'), 3, 'trois signalements enregistrés pour la modération');

-- ===== Déblocage ==============================================================
select tests.authenticate_as(:'alice_id');
select lives_ok(format('select public.unblock_user(%L)', :'troll_id'), 'alice débloque troll');
select ok(not public.is_blocked_between(:'alice_id', :'troll_id'), 'plus de blocage');

select * from finish();
rollback;
