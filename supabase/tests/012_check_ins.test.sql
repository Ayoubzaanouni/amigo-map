begin;
\ir _helpers.psql

select plan(15);

select tests.create_user('alice') as a_id \gset
select tests.create_user('bruno') as b_id \gset
select tests.create_user('mate') as m_id \gset
select tests.create_user('stranger') as s_id \gset

select tests.authenticate_as(:'a_id');
select public.send_friend_request(:'b_id');
select public.create_group('Coloc') as group_id \gset
select public.invite_to_group(:'group_id', :'m_id') as inv \gset
select tests.authenticate_as(:'b_id');
select public.respond_friend_request(:'a_id', true);
select tests.authenticate_as(:'m_id');
select public.respond_to_group_invitation(:'inv', true);

-- ===== Envoi ==================================================================
select tests.authenticate_as(:'a_id');
select throws_ok(format('select public.send_check_in(''arrived'', array[%L]::uuid[])', :'s_id'), '42501', null, 'pas de check-in vers un inconnu');
select throws_ok('select public.send_check_in(''arrived'')', '22023', null, 'au moins un destinataire');
select throws_ok(format('select public.send_check_in(''party'', array[%L]::uuid[])', :'b_id'), '23514', null, 'type de check-in inconnu refusé');

select public.send_check_in('arrived', array[:'b_id']::uuid[], :'group_id', 'Bien rentrée', 'Maison', 48.85, 2.35, 10) as ci \gset
select is((select count(*)::int from public.check_in_recipients where check_in_id = :'ci'), 2, 'destinataires : ami + membres du groupe, sans doublon ni auteur');

select tests.authenticate_as(:'b_id');
select ok(exists(select 1 from public.notifications where type = 'check_in' and title like '%vient d''arriver%' and body like '%Maison%Bien rentrée%'), 'bruno est notifié');
select is((select lat from public.list_check_ins() where id = :'ci'), 48.85::double precision, 'le destinataire voit la position jointe');
select is((select recipient_names from public.list_check_ins() where id = :'ci'), null::text[], 'le destinataire ne voit pas la liste des autres destinataires');

select tests.authenticate_as(:'a_id');
select is(cardinality((select recipient_names from public.list_check_ins() where id = :'ci')), 2, 'l''auteur voit ses destinataires');

select tests.authenticate_as(:'s_id');
select is((select count(*)::int from public.check_ins), 0, 'un inconnu ne voit aucun check-in');
select is((select count(*)::int from public.list_check_ins()), 0, 'liste vide pour un inconnu');

-- ===== Demande de nouvelles ===================================================
select tests.authenticate_as(:'b_id');
select lives_ok(format('select public.request_check_in(%L)', :'a_id'), 'bruno demande des nouvelles à alice');
select throws_ok(format('select public.request_check_in(%L)', :'a_id'), 'P0429', null, 'une seule demande toutes les 10 minutes');
select tests.authenticate_as(:'a_id');
select ok(exists(select 1 from public.notifications where type = 'check_in_request'), 'alice reçoit la demande');

select tests.authenticate_as(:'s_id');
select throws_ok(format('select public.request_check_in(%L)', :'a_id'), '42501', null, 'un inconnu ne peut pas demander de nouvelles');

-- Blocage : plus de demande possible.
select tests.authenticate_as(:'a_id');
select public.block_user(:'m_id');
select tests.authenticate_as(:'m_id');
select throws_ok(format('select public.request_check_in(%L)', :'a_id'), '42501', null, 'demande refusée après un blocage');

select * from finish();
rollback;
