begin;
\ir _helpers.psql

select plan(17);

select tests.create_user('alice') as a_id \gset
select tests.create_user('bruno') as b_id \gset
select tests.create_user('chloe') as c_id \gset
select tests.create_user('stranger') as s_id \gset

select tests.authenticate_as(:'a_id');
select public.send_friend_request(:'b_id');
select public.create_group('Coloc') as group_id \gset
select public.invite_to_group(:'group_id', :'b_id') as inv_b \gset
select tests.authenticate_as(:'b_id');
select public.respond_friend_request(:'a_id', true);
select public.respond_to_group_invitation(:'inv_b', true);

-- ===== Messages privés ========================================================
select tests.authenticate_as(:'a_id');
select throws_ok(format('select public.get_or_create_direct_conversation(%L)', :'s_id'), '42501', null, 'pas de message privé avec un inconnu');
select public.get_or_create_direct_conversation(:'b_id') as dm \gset
select is(public.get_or_create_direct_conversation(:'b_id'), :'dm'::uuid, 'une seule discussion privée par paire');
select public.send_message(:'dm', 'Salut Bruno');

select tests.authenticate_as(:'b_id');
select is(public.get_or_create_direct_conversation(:'a_id'), :'dm'::uuid, 'même discussion dans les deux sens');
select is((select title from public.list_my_conversations() where id = :'dm'), (select display_name from public.profiles where id = :'a_id'), 'le titre est le nom de l''autre personne');
select ok(exists(select 1 from public.notifications where type = 'chat_message' and title = (select display_name from public.profiles where id = :'a_id')), 'notification titrée avec le seul nom de l''expéditeur');

select tests.authenticate_as(:'s_id');
select throws_ok(format('select public.send_message(%L, ''intrus'')', :'dm'), '42501', null, 'un inconnu ne peut pas écrire');
select is((select count(*)::int from public.list_messages(:'dm')), 0, 'un inconnu ne lit pas la discussion');

-- Blocage : plus d'envoi possible.
select tests.authenticate_as(:'b_id');
select public.block_user(:'a_id');
select tests.authenticate_as(:'a_id');
select throws_ok(format('select public.send_message(%L, ''tu es là ?'')', :'dm'), '42501', null, 'envoi refusé après un blocage');
select tests.authenticate_as(:'b_id');
select public.unblock_user(:'a_id');

-- ===== Discussion de groupe ===================================================
select tests.authenticate_as(:'s_id');
select throws_ok(format('select public.get_or_create_group_conversation(%L)', :'group_id'), '42501', null, 'un non-membre n''ouvre pas la discussion du groupe');

select tests.authenticate_as(:'a_id');
select public.get_or_create_group_conversation(:'group_id') as gc \gset
select is(public.get_or_create_group_conversation(:'group_id'), :'gc'::uuid, 'une seule discussion par groupe');
select is((select member_count from public.list_my_conversations() where id = :'gc'), 2, 'tous les membres actuels sont dans la discussion');
select is((select title from public.list_my_conversations() where id = :'gc'), 'Coloc', 'la discussion porte le nom du groupe');

-- Nouveau membre : ajouté automatiquement.
select public.invite_to_group(:'group_id', :'c_id') as inv_c \gset
select tests.authenticate_as(:'c_id');
select public.respond_to_group_invitation(:'inv_c', true);
select ok(exists(select 1 from public.list_my_conversations() where id = :'gc'), 'un nouveau membre rejoint la discussion');

-- Départ : retiré.
select public.leave_group(:'group_id');
select ok(not exists(select 1 from public.list_my_conversations() where id = :'gc'), 'un membre qui part quitte la discussion');
select throws_ok(format('select public.send_message(%L, ''coucou'')', :'gc'), '42501', null, 'il ne peut plus écrire');

-- Renommage du groupe : titre mis à jour.
select tests.authenticate_as(:'a_id');
update public.groups set name = 'Coloc 2026' where id = :'group_id';
select is((select title from public.list_my_conversations() where id = :'gc'), 'Coloc 2026', 'le titre suit le nom du groupe');

-- Les conversations de sortie restent inchangées.
select ok(not exists(select 1 from public.list_my_conversations() where type = 'event' and group_id is not null), 'sorties non affectées');

select * from finish();
rollback;
