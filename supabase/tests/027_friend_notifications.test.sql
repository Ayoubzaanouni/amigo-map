begin;
\ir _helpers.psql

select plan(13);

select tests.create_user('alice', 'Alice') as a_id \gset
select tests.create_user('bruno', 'Bruno') as b_id \gset
select tests.create_user('chloe', 'Chloé') as c_id \gset
select tests.create_user('david', 'David') as d_id \gset

-- ===== Demande reçue ==========================================================
select tests.authenticate_as(:'a_id');
select public.send_friend_request(:'b_id');
select is((select count(*)::int from public.notifications), 0, 'le demandeur ne reçoit rien');

select tests.authenticate_as(:'b_id');
select is(
  (select body from public.notifications where type = 'friend_request'),
  'Alice souhaite vous ajouter en ami',
  'le destinataire est prévenu de la demande'
);
select is(
  (select data from public.notifications where type = 'friend_request'),
  jsonb_build_object('route', 'friends', 'userId', :'a_id'),
  'la notification ouvre la liste d''amis'
);

-- Annuler puis renvoyer ne relance pas la personne.
select tests.authenticate_as(:'a_id');
select public.remove_friendship(:'b_id');
select public.send_friend_request(:'b_id');
select tests.authenticate_as(:'b_id');
select is((select count(*)::int from public.notifications where type = 'friend_request'), 1, 'au plus une notification par jour et par demandeur');

-- Le lendemain, une nouvelle demande prévient à nouveau.
select tests.clear_authentication();
update public.notifications set created_at = now() - interval '25 hours' where user_id = :'b_id';
select tests.authenticate_as(:'a_id');
select public.remove_friendship(:'b_id');
select public.send_friend_request(:'b_id');
select tests.authenticate_as(:'b_id');
select is((select count(*)::int from public.notifications where type = 'friend_request'), 2, 'nouvelle notification après un jour');

-- ===== Acceptation ============================================================
select public.respond_friend_request(:'a_id', true);
select is((select count(*)::int from public.notifications where type = 'friend_request_accepted'), 0, 'celui qui accepte ne reçoit rien');
select tests.authenticate_as(:'a_id');
select is(
  (select body from public.notifications where type = 'friend_request_accepted'),
  'Bruno et vous êtes maintenant amis',
  'le demandeur est prévenu de l''acceptation'
);

-- ===== Refus ==================================================================
select public.send_friend_request(:'c_id');
select tests.authenticate_as(:'c_id');
select public.respond_friend_request(:'a_id', false);
select tests.authenticate_as(:'a_id');
select is((select count(*)::int from public.notifications), 1, 'un refus ne prévient personne');

-- ===== Demande croisée ========================================================
select tests.authenticate_as(:'b_id');
select public.send_friend_request(:'c_id');
select tests.authenticate_as(:'c_id');
select is(public.send_friend_request(:'b_id')::text, 'accepted', 'une demande croisée vaut acceptation');
select tests.authenticate_as(:'b_id');
select is(
  (select body from public.notifications where type = 'friend_request_accepted'),
  'Chloé et vous êtes maintenant amis',
  'la première personne est prévenue'
);

-- ===== Lien d'invitation ======================================================
select token as link from public.create_invite_link('friend') \gset
select tests.authenticate_as(:'d_id');
-- David avait déjà une demande en attente : c'est bien Bruno qui est prévenu.
select public.send_friend_request(:'b_id');
select public.accept_invite(:'link');
select is((select count(*)::int from public.notifications), 0, 'ouvrir un lien ne prévient pas son utilisateur');
select tests.authenticate_as(:'b_id');
select ok(
  exists(select 1 from public.notifications where type = 'friend_request_accepted' and body = 'David et vous êtes maintenant amis'),
  'le créateur du lien est prévenu'
);
select tests.authenticate_as(:'d_id');
select public.accept_invite(:'link');
select tests.authenticate_as(:'b_id');
select is(
  (select count(*)::int from public.notifications where data ->> 'userId' = :'d_id' and type = 'friend_request_accepted'),
  1,
  'rouvrir le lien ne prévient pas une seconde fois'
);

select * from finish();
rollback;
