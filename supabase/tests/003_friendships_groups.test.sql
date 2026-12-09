begin;
\ir _helpers.psql

select plan(39);

select tests.create_user('owner') as owner_id \gset
select tests.create_user('admin') as admin_id \gset
select tests.create_user('member') as member_id \gset
select tests.create_user('outsider') as outsider_id \gset
select tests.create_user('invitee') as invitee_id \gset

-- ===== Amitiés ===============================================================
select tests.authenticate_as(:'owner_id');
select is(public.send_friend_request(:'outsider_id')::text, 'pending', 'envoi d''une demande d''ami');
select is(public.send_friend_request(:'outsider_id')::text, 'pending', 'une demande répétée reste en attente');
select throws_ok(format('select public.send_friend_request(%L)', :'owner_id'), '22023', null, 'on ne peut pas s''ajouter soi-même');
select is((select direction from public.list_my_friendships() where user_id = :'outsider_id'), 'outgoing', 'la demande apparaît comme envoyée');

select tests.authenticate_as(:'outsider_id');
select is((select direction from public.list_my_friendships() where user_id = :'owner_id'), 'incoming', 'la demande apparaît comme reçue');
select is(
  (select display_name from public.list_my_friendships() where user_id = :'owner_id'),
  'owner',
  'le destinataire voit l''identité minimale du demandeur'
);
select lives_ok(format('select public.respond_friend_request(%L, true)', :'owner_id'), 'acceptation de la demande');
select ok(public.are_friends(:'owner_id', :'outsider_id'), 'les deux personnes sont amies');
select ok(public.are_connected(:'outsider_id', :'owner_id'), 'des amis sont en relation (visibilité des profils)');
select is(
  (select count(*)::int from public.profiles where id = :'owner_id'),
  1,
  'un ami voit le profil privé de son ami'
);
select lives_ok(format('select public.remove_friendship(%L)', :'owner_id'), 'suppression de l''ami');
select ok(not public.are_friends(:'owner_id', :'outsider_id'), 'l''amitié est supprimée');

-- Demande croisée : acceptation automatique.
select tests.authenticate_as(:'member_id');
select public.send_friend_request(:'admin_id');
select tests.authenticate_as(:'admin_id');
select is(public.send_friend_request(:'member_id')::text, 'accepted', 'une demande croisée vaut acceptation');

-- Personne ne manipule directement la table.
select throws_ok(
  format('insert into public.friendships (user_a, user_b, requested_by, status) values (%L, %L, %L, ''accepted'')',
    least(:'admin_id'::uuid, :'invitee_id'::uuid), greatest(:'admin_id'::uuid, :'invitee_id'::uuid), :'admin_id'),
  '42501', null, 'insertion directe d''une amitié interdite'
);

-- ===== Groupes ===============================================================
select tests.authenticate_as(:'owner_id');
select public.create_group('Amis de Lyon', 'Description', '#FF7A59') as group_id \gset
select is(public.group_role_of(:'group_id')::text, 'owner', 'le créateur est propriétaire');
select is((select member_count from public.list_my_groups() where id = :'group_id'), 1, 'le groupe compte 1 membre');

select public.invite_to_group(:'group_id', :'admin_id') as inv_admin \gset
select public.invite_to_group(:'group_id', :'member_id') as inv_member \gset
select public.invite_to_group(:'group_id', :'invitee_id') as inv_invitee \gset
select is(public.invite_to_group(:'group_id', :'invitee_id'), :'inv_invitee'::uuid, 'une seconde invitation réutilise la première');
select is((select count(*)::int from public.list_group_pending_invitations(:'group_id')), 3, 'le propriétaire voit les invitations en attente');
select tests.authenticate_as(:'outsider_id');
select is((select count(*)::int from public.list_group_pending_invitations(:'group_id')), 0, 'un non-membre ne voit pas les invitations du groupe');

-- L'invité voit le groupe et l'invitation, pas les membres.
select tests.authenticate_as(:'invitee_id');
select is((select count(*)::int from public.groups where id = :'group_id'), 1, 'l''invité voit le groupe');
select is((select group_name from public.list_my_group_invitations() where id = :'inv_invitee'), 'Amis de Lyon', 'l''invité voit son invitation');
select is((select count(*)::int from public.group_members where group_id = :'group_id'), 0, 'l''invité ne voit pas les membres');
select lives_ok(format('select public.respond_to_group_invitation(%L, false)', :'inv_invitee'), 'refus de l''invitation');
select is((select count(*)::int from public.groups where id = :'group_id'), 0, 'après refus, le groupe n''est plus visible');

select tests.authenticate_as(:'admin_id');
select public.respond_to_group_invitation(:'inv_admin', true);
select tests.authenticate_as(:'member_id');
select public.respond_to_group_invitation(:'inv_member', true);
select is((select count(*)::int from public.list_group_members(:'group_id')), 3, 'un membre voit les 3 membres');
select throws_ok(format('select public.respond_to_group_invitation(%L, true)', :'inv_member'), 'P0002', null, 'une invitation ne sert qu''une fois');

-- Un étranger ne voit rien.
select tests.authenticate_as(:'outsider_id');
select is((select count(*)::int from public.groups where id = :'group_id'), 0, 'un non-membre ne voit pas le groupe');
select is((select count(*)::int from public.list_group_members(:'group_id')), 0, 'un non-membre ne voit pas les membres');
select throws_ok(format('select public.invite_to_group(%L, %L)', :'group_id', :'outsider_id'), '42501', null, 'un non-membre ne peut pas inviter');

-- Rôles.
select tests.authenticate_as(:'member_id');
select throws_ok(format('select public.invite_to_group(%L, %L)', :'group_id', :'outsider_id'), '42501', null, 'un simple membre ne peut pas inviter');
select throws_ok(format('select public.set_group_member_role(%L, %L, ''admin'')', :'group_id', :'member_id'), '42501', null, 'un membre ne peut pas se promouvoir');

select tests.authenticate_as(:'owner_id');
select lives_ok(format('select public.set_group_member_role(%L, %L, ''admin'')', :'group_id', :'admin_id'), 'le propriétaire nomme un administrateur');

select tests.authenticate_as(:'admin_id');
select throws_ok(format('select public.remove_group_member(%L, %L)', :'group_id', :'owner_id'), '42501', null, 'personne n''exclut le propriétaire');
update public.groups set name = 'Amis de Lyon !' where id = :'group_id';
select is((select name from public.groups where id = :'group_id'), 'Amis de Lyon !', 'un administrateur modifie le groupe');
select throws_ok(format('select public.delete_group(%L)', :'group_id'), '42501', null, 'un administrateur ne peut pas supprimer le groupe');

-- Départ du propriétaire : l'administrateur hérite.
select tests.authenticate_as(:'owner_id');
select lives_ok(format('select public.leave_group(%L)', :'group_id'), 'le propriétaire quitte le groupe');
select tests.authenticate_as(:'admin_id');
select is(public.group_role_of(:'group_id')::text, 'owner', 'l''administrateur le plus ancien devient propriétaire');

-- Exclusion puis départ du dernier membre.
select lives_ok(format('select public.remove_group_member(%L, %L)', :'group_id', :'member_id'), 'le propriétaire exclut un membre');
select public.leave_group(:'group_id');
select tests.clear_authentication();
select is((select count(*)::int from public.groups where id = :'group_id'), 0, 'le groupe sans membre est supprimé');

select * from finish();
rollback;
