begin;
\ir _helpers.psql

select plan(24);

select tests.create_user('host') as host_id \gset
select tests.create_user('guest') as guest_id \gset
select tests.create_user('member') as member_id \gset

select tests.authenticate_as(:'host_id');
select public.create_group('Voyage') as group_id \gset
select public.create_event('Rando', now() + interval '2 days') as event_id \gset

-- ===== Création ===============================================================
select token as friend_token from public.create_invite_link('friend') \gset
select matches(:'friend_token'::text, '^[A-Za-z0-9_-]{22}$', 'jeton aléatoire base64url de 22 caractères');
select is((select token from public.create_invite_link('friend')), :'friend_token'::text, 'le lien actif est réutilisé');
select token as group_token from public.create_invite_link('group', :'group_id') \gset
select token as event_token from public.create_invite_link('event', :'event_id') \gset
select isnt(:'group_token'::text, :'friend_token'::text, 'un lien différent par cible');
select throws_ok('select * from public.create_invite_link(''friend'', gen_random_uuid())', '22023', null, 'un lien ami n''a pas de cible');

select tests.authenticate_as(:'guest_id');
select throws_ok(format('select * from public.create_invite_link(''group'', %L)', :'group_id'), '42501', null, 'seuls les administrateurs créent un lien de groupe');
select throws_ok(format('select * from public.create_invite_link(''event'', %L)', :'event_id'), '42501', null, 'seul l''organisateur crée un lien de sortie');
select throws_ok('select * from public.invite_links', '42501', null, 'la table des liens n''est pas lisible directement');

-- ===== Aperçu sans effet ======================================================
select is((select status from public.get_invite(:'friend_token')), 'valid', 'aperçu d''un lien ami valide');
select is((select inviter_name from public.get_invite(:'friend_token')), 'host', 'l''aperçu montre qui invite');
select is((select group_name from public.get_invite(:'group_token')), 'Voyage', 'l''aperçu montre le groupe');
select is((select event_title from public.get_invite(:'event_token')), 'Rando', 'l''aperçu montre la sortie');
select ok(not public.are_friends(:'guest_id', :'host_id'), 'ouvrir un lien ne crée aucune relation');
select is((select count(*)::int from public.get_invite('jeton-inexistant')), 0, 'un jeton inconnu ne révèle rien');

-- ===== Acceptation ============================================================
select is((public.accept_invite(:'friend_token'))->>'kind', 'friend', 'acceptation du lien ami');
select ok(public.are_friends(:'guest_id', :'host_id'), 'les deux personnes sont amies');
select is((select status from public.get_invite(:'friend_token')), 'already', 'le lien indique « déjà amis »');

select public.accept_invite(:'group_token');
select is(public.group_role_of(:'group_id')::text, 'member', 'acceptation du lien de groupe : membre');
select is(public.location_access_level(:'host_id'), 'none', 'rejoindre un groupe ne donne pas accès à la localisation');

select public.accept_invite(:'event_token');
select is((select my_status from public.get_event(:'event_id')), 'pending', 'acceptation du lien de sortie : invité, réponse à donner');
select ok(
  exists(select 1 from public.conversation_members cm join public.conversations c on c.id = cm.conversation_id
         where c.event_id = :'event_id' and cm.user_id = auth.uid()),
  'l''invité rejoint la conversation de la sortie'
);

select tests.authenticate_as(:'host_id');
select throws_ok(format('select public.accept_invite(%L)', :'friend_token'), '22023', null, 'on n''accepte pas son propre lien');

-- ===== Révocation et expiration ===============================================
select lives_ok(format('select public.revoke_invite_link(%L)', :'group_token'), 'révocation du lien de groupe');
select tests.authenticate_as(:'member_id');
select throws_ok(format('select public.accept_invite(%L)', :'group_token'), 'P0002', null, 'un lien révoqué est refusé');
select tests.clear_authentication();
update public.invite_links set expires_at = now() - interval '1 minute' where token = :'friend_token';
select tests.authenticate_as(:'member_id');
select is((select status from public.get_invite(:'friend_token')), 'expired', 'un lien expiré est signalé');

select * from finish();
rollback;
