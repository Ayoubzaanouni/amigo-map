begin;
\ir _helpers.psql

select plan(16);

select tests.create_user('alice') as a_id \gset
select tests.create_user('bruno') as b_id \gset
select tests.create_user('chloe') as c_id \gset
select tests.create_user('stranger') as s_id \gset

-- Alice et Bruno sont amis ; Chloé est seulement dans un groupe avec Alice.
select tests.authenticate_as(:'a_id');
select public.send_friend_request(:'b_id');
select public.create_group('Coloc') as group_id \gset
select public.invite_to_group(:'group_id', :'c_id') as inv_c \gset
select tests.authenticate_as(:'b_id');
select public.respond_friend_request(:'a_id', true);
select tests.authenticate_as(:'c_id');
select public.respond_to_group_invitation(:'inv_c', true);

-- ===== Validation =============================================================
select tests.authenticate_as(:'a_id');
select throws_ok($$select public.set_my_status('', null, now() + interval '1 hour')$$, '22023', null, 'emoji obligatoire');
select throws_ok($$select public.set_my_status('🍻', repeat('x', 81), now() + interval '1 hour')$$, '22023', null, 'texte limité à 80 caractères');
select throws_ok($$select public.set_my_status('🍻', null, now() + interval '1 minute')$$, '22023', null, 'durée minimale');
select throws_ok($$select public.set_my_status('🍻', null, now() + interval '8 days')$$, '22023', null, 'durée maximale de 7 jours');

-- ===== Publication et visibilité ==============================================
select is(public.set_my_status('🍻', ' Dispo pour un verre ', now() + interval '3 hours', true), 1, 'seul l''ami est prévenu (pas le co-membre)');
select is((select text from public.user_statuses where user_id = :'a_id'), 'Dispo pour un verre', 'texte nettoyé');
select is(public.set_my_status('🍻', 'Toujours dispo', now() + interval '3 hours', true), 0, 'au plus une notification toutes les 3 heures');

select tests.authenticate_as(:'b_id');
select ok(exists(select 1 from public.notifications where type = 'friend_status' and body = '🍻 Dispo pour un verre'), 'l''ami reçoit la notification');
select is((select emoji || ' ' || text from public.list_statuses() where user_id = :'a_id'), '🍻 Toujours dispo', 'un ami voit le statut');
select is((select count(*)::int from public.user_statuses), 0, 'la table n''est lisible que par son auteur');

select tests.authenticate_as(:'c_id');
select ok(exists(select 1 from public.list_statuses() where user_id = :'a_id'), 'un membre d''un groupe commun voit le statut');
select is((select count(*)::int from public.notifications where type = 'friend_status'), 0, 'un co-membre n''est pas notifié');

select tests.authenticate_as(:'s_id');
select is((select count(*)::int from public.list_statuses()), 0, 'un inconnu ne voit rien');

-- Blocage : plus visible.
select tests.authenticate_as(:'b_id');
select public.block_user(:'a_id');
select is((select count(*)::int from public.list_statuses() where user_id = :'a_id'), 0, 'statut masqué après un blocage');
select public.unblock_user(:'a_id');

-- ===== Expiration et effacement ===============================================
select tests.clear_authentication();
update public.user_statuses set expires_at = now() - interval '1 minute' where user_id = :'a_id';
select tests.authenticate_as(:'c_id');
select is((select count(*)::int from public.list_statuses() where user_id = :'a_id'), 0, 'un statut expiré n''est plus visible');

select tests.authenticate_as(:'a_id');
select public.set_my_status('😴', null, now() + interval '1 hour');
select public.clear_my_status();
select is((select count(*)::int from public.user_statuses where user_id = :'a_id'), 0, 'effacer son statut');

select * from finish();
rollback;
