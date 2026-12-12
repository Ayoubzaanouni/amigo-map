begin;
\ir _helpers.psql

select plan(17);

select tests.create_user('alice') as a_id \gset
select tests.create_user('bruno') as b_id \gset
select tests.create_user('chloe') as c_id \gset
select tests.create_user('declined') as d_id \gset
select tests.create_user('stranger') as s_id \gset

select tests.authenticate_as(:'a_id');
select public.send_friend_request(:'b_id');
select public.send_friend_request(:'c_id');
select public.send_friend_request(:'d_id');
select tests.authenticate_as(:'b_id');
select public.respond_friend_request(:'a_id', true);
select tests.authenticate_as(:'c_id');
select public.respond_friend_request(:'a_id', true);
select tests.authenticate_as(:'d_id');
select public.respond_friend_request(:'a_id', true);
select tests.authenticate_as(:'a_id');
select public.create_event('Pique-nique', now() + interval '3 days',
  p_invitee_ids => array[:'b_id', :'c_id', :'d_id']::uuid[]) as event_id \gset
select tests.authenticate_as(:'d_id');
select public.respond_to_event(:'event_id', 'declined');

-- ===== Ajout ==================================================================
select tests.authenticate_as(:'a_id');
select public.add_event_item(:'event_id', ' Chips ') as chips \gset
select public.add_event_item(:'event_id', 'Enceinte', true) as speaker \gset
select is((select label from public.list_event_items(:'event_id') where id = :'chips'), 'Chips', 'élément ajouté et nettoyé');
select is((select assigned_to from public.list_event_items(:'event_id') where id = :'speaker'), :'a_id'::uuid, 'ajouté en s''en chargeant');
select throws_ok(format('select public.add_event_item(%L, ''   '')', :'event_id'), '22023', null, 'libellé obligatoire');

select tests.authenticate_as(:'d_id');
select throws_ok(format('select public.add_event_item(%L, ''Bières'')', :'event_id'), '42501', null, 'un invité qui a refusé ne participe pas');
select is((select count(*)::int from public.list_event_items(:'event_id')), 0, 'ni ne voit la liste');

select tests.authenticate_as(:'s_id');
select is((select count(*)::int from public.event_items), 0, 'un inconnu ne voit rien (RLS)');
select throws_ok(format('select public.claim_event_item(%L, true)', :'chips'), 'P0002', null, 'un inconnu ne se charge de rien');

-- ===== Prise en charge ========================================================
select tests.authenticate_as(:'b_id');
select public.add_event_item(:'event_id', 'Bières') as beers \gset
select lives_ok(format('select public.claim_event_item(%L, true)', :'chips'), 'un invité se charge d''un élément');
select is((select assigned_name from public.list_event_items(:'event_id') where id = :'chips'), (select display_name from public.profiles where id = :'b_id'), 'avec son nom');

select tests.authenticate_as(:'c_id');
select throws_ok(format('select public.claim_event_item(%L, true)', :'chips'), '23505', null, 'déjà pris par quelqu''un d''autre');
select throws_ok(format('select public.claim_event_item(%L, false)', :'chips'), '42501', null, 'on ne désiste pas quelqu''un d''autre');
select lives_ok(format('select public.set_event_item_done(%L, true)', :'chips'), 'tout participant peut cocher');

select tests.authenticate_as(:'b_id');
select public.claim_event_item(:'chips', false);
select is(
  (select row(assigned_to, done) from public.list_event_items(:'event_id') where id = :'chips'),
  row(null::uuid, false),
  'se désister libère l''élément et le décoche'
);

-- ===== Suppression ============================================================
select tests.authenticate_as(:'c_id');
select throws_ok(format('select public.delete_event_item(%L)', :'beers'), '42501', null, 'seul l''auteur ou l''organisateur supprime');
select tests.authenticate_as(:'a_id');
select lives_ok(format('select public.delete_event_item(%L)', :'beers'), 'l''organisateur supprime');

-- ===== Annulation =============================================================
select public.cancel_event(:'event_id');
select throws_ok(format('select public.add_event_item(%L, ''Glaçons'')', :'event_id'), '22023', null, 'plus de modification après annulation');
select is((select count(*)::int from public.list_event_items(:'event_id')), 2, 'la liste reste consultable');

select * from finish();
rollback;
