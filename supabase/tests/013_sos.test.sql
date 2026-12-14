begin;
\ir _helpers.psql

select plan(17);

select tests.create_user('alice') as a_id \gset
select tests.create_user('bruno') as b_id \gset
select tests.create_user('chloe') as c_id \gset
select tests.create_user('stranger') as s_id \gset

select tests.authenticate_as(:'a_id');
select public.send_friend_request(:'b_id');
select public.send_friend_request(:'c_id');
select tests.authenticate_as(:'b_id');
select public.respond_friend_request(:'a_id', true);
select tests.authenticate_as(:'c_id');
select public.respond_friend_request(:'a_id', true);

-- ===== Contacts d'urgence =====================================================
select tests.authenticate_as(:'a_id');
select throws_ok('select public.trigger_sos(48.85, 2.35)', '22023', null, 'pas d''alerte sans contact d''urgence');
select throws_ok(format('select public.add_emergency_contact(%L)', :'s_id'), '42501', null, 'un inconnu ne peut pas être contact d''urgence');
select lives_ok(format('select public.add_emergency_contact(%L)', :'b_id'), 'bruno devient contact d''urgence');
select public.add_emergency_contact(:'c_id');
select is((select count(*)::int from public.list_emergency_contacts() where direction = 'mine'), 2, 'alice a 2 contacts');

select tests.authenticate_as(:'b_id');
select is((select count(*)::int from public.list_emergency_contacts() where direction = 'of'), 1, 'bruno sait qu''il est contact d''alice');
select ok(exists(select 1 from public.notifications where body like '%contacts d''urgence%'), 'bruno est prévenu qu''il a été choisi');

-- chloé se retire de la liste d'alice.
select tests.authenticate_as(:'c_id');
select public.leave_emergency_contacts(:'a_id');
select tests.authenticate_as(:'a_id');
select is((select count(*)::int from public.list_emergency_contacts() where direction = 'mine'), 1, 'un contact peut se retirer');

-- ===== Alerte =================================================================
select public.trigger_sos(48.85, 2.35, 12, 'Je suis perdue') as sos \gset
select is(public.trigger_sos(48.86, 2.36), :'sos'::uuid, 'une seule alerte active : la position est mise à jour');
select is((select lat from public.sos_alerts where id = :'sos'), 48.86::double precision, 'position de l''alerte mise à jour');

select tests.authenticate_as(:'b_id');
select is((select count(*)::int from public.notifications where type = 'sos'), 1, 'bruno reçoit une seule notification SOS');
select is((select display_name from public.list_sos_alerts() where id = :'sos'), (select display_name from public.profiles where id = :'a_id'), 'bruno voit l''alerte');
select is((select lat from public.list_sos_alerts() where id = :'sos'), 48.86::double precision, 'bruno voit la position');

select tests.authenticate_as(:'c_id');
select is((select count(*)::int from public.list_sos_alerts()), 0, 'chloé (retirée avant) ne voit pas l''alerte');
select tests.authenticate_as(:'s_id');
select is((select count(*)::int from public.sos_alerts), 0, 'un inconnu ne voit aucune alerte');

-- ===== Fin d'alerte ===========================================================
select tests.authenticate_as(:'a_id');
select public.resolve_sos();
select is((select count(*)::int from public.list_sos_alerts()), 0, 'l''alerte terminée disparaît pour son auteur');
select tests.authenticate_as(:'b_id');
select ok(exists(select 1 from public.notifications where type = 'sos_resolved' and title like '%va bien%'), 'bruno est prévenu que tout va bien');
select isnt((select resolved_at from public.list_sos_alerts() where id = :'sos'), null, 'bruno voit l''alerte comme terminée (24 h)');

select * from finish();
rollback;
