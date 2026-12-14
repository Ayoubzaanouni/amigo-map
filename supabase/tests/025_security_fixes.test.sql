begin;
\ir _helpers.psql

select plan(29);

select tests.create_user('owner') as o_id \gset
select tests.create_user('admin') as a_id \gset
select tests.create_user('member') as m_id \gset
select tests.create_user('outsider') as x_id \gset

-- ===== Fonctions d'aide : plus d'interrogation sur des tiers ==================
select tests.authenticate_as(:'x_id');
select throws_ok(format('select public.is_blocked_between(%L, %L)', :'o_id', :'a_id'), '42501', null, 'is_blocked_between non exposée');
select throws_ok(format('select public.are_friends(%L, %L)', :'o_id', :'a_id'), '42501', null, 'are_friends non exposée');
select throws_ok(format('select public.are_connected(%L, %L)', :'o_id', :'a_id'), '42501', null, 'are_connected non exposée');
select throws_ok(format('select public.group_role_of(gen_random_uuid(), %L)', :'o_id'), '42501', null, 'group_role_of non exposée');
select throws_ok(format('select public.location_access_level(%L, %L)', :'o_id', :'a_id'), '42501', null, 'location_access_level non exposée');
select throws_ok(format('select public.can_see_live_position(%L, %L)', :'o_id', :'a_id'), '42501', null, 'can_see_live_position non exposée');
select throws_ok(format('select public.has_active_bubble(%L)', :'o_id'), '42501', null, 'has_active_bubble non exposée');
select ok(not public.is_connected_with(:'o_id'), 'is_connected_with ne concerne que soi');

-- ===== Liens d'invitation de groupe ==========================================
select tests.authenticate_as(:'o_id');
select public.create_group('Bande') as g_id \gset
select token as owner_token from public.create_invite_link('group', :'g_id') \gset

select tests.authenticate_as(:'a_id');
select public.accept_invite(:'owner_token');
select tests.authenticate_as(:'m_id');
select public.accept_invite(:'owner_token');

select tests.authenticate_as(:'o_id');
select public.set_group_member_role(:'g_id', :'a_id', 'admin');
select public.set_group_member_role(:'g_id', :'m_id', 'admin');

select tests.authenticate_as(:'a_id');
select token as admin_token from public.create_invite_link('group', :'g_id') \gset
select tests.authenticate_as(:'m_id');
select token as demoted_token from public.create_invite_link('group', :'g_id') \gset

-- L'administrateur est retiré, l'autre redevient simple membre.
select tests.authenticate_as(:'o_id');
select public.remove_group_member(:'g_id', :'a_id');
select public.set_group_member_role(:'g_id', :'m_id', 'member');

select tests.clear_authentication();
select isnt((select revoked_at from public.invite_links where token = :'admin_token'), null, 'lien révoqué quand son créateur est retiré du groupe');
select isnt((select revoked_at from public.invite_links where token = :'demoted_token'), null, 'lien révoqué quand son créateur perd son rôle');
select is((select revoked_at from public.invite_links where token = :'owner_token'), null, 'le lien du propriétaire reste valide');

select tests.authenticate_as(:'x_id');
select is((select status from public.get_invite(:'admin_token')), 'revoked', 'l''aperçu signale le lien révoqué');
select throws_ok(format('select public.accept_invite(%L)', :'admin_token'), 'P0002', null, 'le lien d''un ancien administrateur est refusé');
select throws_ok(format('select public.accept_invite(%L)', :'demoted_token'), 'P0002', null, 'le lien d''un administrateur rétrogradé est refusé');

-- Même si la révocation avait échoué, un lien dont le créateur n'est plus admin est refusé.
select tests.clear_authentication();
update public.invite_links set revoked_at = null where token = :'admin_token';
select tests.authenticate_as(:'x_id');
select throws_ok(format('select public.accept_invite(%L)', :'admin_token'), 'P0002', null, 'le rôle du créateur est vérifié à l''acceptation');
select lives_ok(format('select public.accept_invite(%L)', :'owner_token'), 'le lien du propriétaire fonctionne toujours');

-- ===== Message supprimé : image et sondage ====================================
select tests.authenticate_as(:'o_id');
select public.get_or_create_group_conversation(:'g_id') as conv_id \gset
select public.send_message(:'conv_id', null, :'conv_id' || '/' || :'o_id' || '/photo.jpg') as img_msg \gset
select public.create_poll(:'conv_id', 'On sort ?', array['Oui', 'Non']) as poll_msg \gset
select is(public.delete_message(:'img_msg'), :'conv_id' || '/' || :'o_id' || '/photo.jpg', 'delete_message renvoie le chemin de l''image à supprimer');
select is(public.delete_message(:'poll_msg'), null, 'pas d''image pour un sondage');

select tests.authenticate_as(:'m_id');
select is((select image_path from public.messages where id = :'img_msg'), null, 'le chemin de l''image n''est plus lisible');
select is((select count(*)::int from public.polls where message_id = :'poll_msg'), 0, 'le sondage supprimé n''est plus lisible');

-- ===== Blocage : SOS, contacts d'urgence, check-ins ===========================
select tests.authenticate_as(:'o_id');
select public.send_friend_request(:'m_id');
select tests.authenticate_as(:'m_id');
select public.respond_friend_request(:'o_id', true);
select tests.authenticate_as(:'o_id');
select public.add_emergency_contact(:'m_id');
select public.trigger_sos(48.85, 2.35);
select public.send_check_in('safe', array[:'m_id']::uuid[], null, null, null, 48.85, 2.35);

select tests.authenticate_as(:'m_id');
select is((select count(*)::int from public.sos_alerts), 1, 'le contact voit l''alerte SOS');
select is((select count(*)::int from public.check_ins), 1, 'le destinataire voit le check-in');

select tests.authenticate_as(:'o_id');
select public.block_user(:'m_id');

select tests.authenticate_as(:'m_id');
select is((select count(*)::int from public.sos_alerts), 0, 'la personne bloquée ne voit plus l''alerte SOS');
select is((select count(*)::int from public.list_sos_alerts()), 0, 'ni par list_sos_alerts');
select is((select count(*)::int from public.emergency_contacts), 0, 'plus de lien de contact d''urgence');
select is((select count(*)::int from public.check_ins), 0, 'ni le check-in reçu');

-- ===== Historique : jamais les positions prises pendant une bulle =============
select tests.authenticate_as(:'o_id');
select public.send_friend_request(:'a_id');
select tests.authenticate_as(:'a_id');
select public.respond_friend_request(:'o_id', true);

select tests.authenticate_as(:'o_id');
select public.set_location_history(true, 7, true);
select public.start_location_share(array[:'a_id']::uuid[], null, 180) as share_id \gset
-- now() est figé dans la transaction : le partage est antidaté pour couvrir les points.
select tests.clear_authentication();
update public.location_shares set started_at = now() - interval '1 hour' where id = :'share_id';
select tests.authenticate_as(:'o_id');
select public.update_live_position(48.8566, 2.3522, 10, null, null, now() - interval '40 minutes');
select public.start_bubble(48.8566, 2.3522, 3000, 1);
select public.update_live_position(48.8593, 2.3522, 10, null, null, now() - interval '30 minutes');
select public.stop_bubble();
select public.update_live_position(48.8700, 2.3700, 10, null, null, now() - interval '20 minutes');

select is((select count(*)::int from public.list_location_history(:'o_id', now() - interval '1 day', now())), 3, 'la personne voit tout son historique, bulle comprise');

select tests.authenticate_as(:'a_id');
select is((select count(*)::int from public.list_location_history(:'o_id', now() - interval '1 day', now())), 2, 'le destinataire ne voit pas la période de la bulle');
select ok(not exists(
  select 1 from public.list_location_history(:'o_id', now() - interval '1 day', now()) where lat = 48.8593
), 'aucun point pris pendant la bulle');

select * from finish();
rollback;
