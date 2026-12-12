begin;
\ir _helpers.psql

select plan(20);

select tests.create_user('alice') as a_id \gset
select tests.create_user('bruno') as b_id \gset
select tests.create_user('chloe') as c_id \gset
select tests.create_user('stranger') as s_id \gset

select tests.authenticate_as(:'a_id');
select public.create_group('Coloc') as group_id \gset
select public.invite_to_group(:'group_id', :'b_id') as inv_b \gset
select public.invite_to_group(:'group_id', :'c_id') as inv_c \gset
select tests.authenticate_as(:'b_id');
select public.respond_to_group_invitation(:'inv_b', true);
select tests.authenticate_as(:'c_id');
select public.respond_to_group_invitation(:'inv_c', true);

select tests.authenticate_as(:'a_id');
select public.get_or_create_group_conversation(:'group_id') as gc \gset

-- ===== Création ===============================================================
select throws_ok(format('select public.create_poll(%L, ''Quand ?'', array[''Samedi''])', :'gc'), '22023', null, 'au moins 2 options');
select throws_ok(format('select public.create_poll(%L, ''Quand ?'', array[''Samedi'', '' samedi '', ''''])', :'gc'), '22023', null, 'doublons et options vides ignorés');
select throws_ok(format('select public.create_poll(%L, ''   '', array[''A'', ''B''])', :'gc'), '22023', null, 'question obligatoire');
select throws_ok(
  format('select public.create_poll(%L, ''Trop'', array[%s])', :'gc', (select string_agg(quote_literal('o' || i), ',') from generate_series(1, 11) i)),
  '22023', null, '10 options au maximum'
);

select public.create_poll(:'gc', 'Où on mange ?', array['Pizza', 'Sushi', 'Burger']) as poll_msg \gset
select id as poll_id from public.polls where message_id = :'poll_msg' \gset
select is((select kind::text from public.messages where id = :'poll_msg'), 'poll', 'le sondage est un message du chat');
select is(
  (select jsonb_path_query_array(poll, '$.options[*].label') from public.list_messages(:'gc') where id = :'poll_msg'),
  '["Pizza", "Sushi", "Burger"]'::jsonb,
  'options dans l''ordre'
);

select tests.authenticate_as(:'s_id');
select throws_ok(format('select public.create_poll(%L, ''Intrus'', array[''A'', ''B''])', :'gc'), '42501', null, 'un non-membre ne crée pas de sondage');
select throws_ok(format('select public.vote_poll(%L, array[]::uuid[])', :'poll_id'), 'P0002', null, 'un non-membre ne vote pas');
select is((select count(*)::int from public.polls), 0, 'un non-membre ne voit pas les sondages (RLS)');

-- ===== Votes ==================================================================
select tests.authenticate_as(:'b_id');
select ok(exists(select 1 from public.notifications where type = 'chat_message' and body = 'Sondage : Où on mange ?'), 'les membres sont notifiés');
select id as pizza from public.poll_options where poll_id = :'poll_id' and label = 'Pizza' \gset
select id as sushi from public.poll_options where poll_id = :'poll_id' and label = 'Sushi' \gset
select throws_ok(format('select public.vote_poll(%L, array[%L, %L]::uuid[])', :'poll_id', :'pizza', :'sushi'), '22023', null, 'un seul choix dans un sondage simple');
select lives_ok(format('select public.vote_poll(%L, array[%L]::uuid[])', :'poll_id', :'pizza'), 'vote enregistré');
select public.vote_poll(:'poll_id', array[:'sushi']::uuid[]);
select is((select count(*)::int from public.poll_votes where user_id = :'b_id'), 1, 'changer d''avis remplace le vote');

select tests.authenticate_as(:'c_id');
select public.vote_poll(:'poll_id', array[:'sushi']::uuid[]);
select is(
  (select poll -> 'options' -> 1 from public.list_messages(:'gc') where id = :'poll_msg'),
  jsonb_build_object('id', :'sushi'::uuid, 'label', 'Sushi', 'votes', 2, 'mine', true,
    'voters', jsonb_build_array((select display_name from public.profiles where id = :'b_id'), (select display_name from public.profiles where id = :'c_id'))),
  'décompte, son vote et les votants'
);
select is((select (poll ->> 'voterCount')::int from public.list_messages(:'gc') where id = :'poll_msg'), 2, 'nombre de votants');
select public.vote_poll(:'poll_id', array[]::uuid[]);
select is((select count(*)::int from public.poll_votes where user_id = :'c_id'), 0, 'une sélection vide retire le vote');

-- Option d'un autre sondage refusée.
select tests.authenticate_as(:'a_id');
select public.create_poll(:'gc', 'Activités ?', array['Ciné', 'Bowling', 'Karaoké'], true) as multi_msg \gset
select id as multi_id from public.polls where message_id = :'multi_msg' \gset
select throws_ok(format('select public.vote_poll(%L, array[%L]::uuid[])', :'multi_id', :'pizza'), '22023', null, 'option d''un autre sondage refusée');
select lives_ok(
  format('select public.vote_poll(%L, (select array_agg(id) from public.poll_options where poll_id = %L))', :'multi_id', :'multi_id'),
  'plusieurs choix dans un sondage multiple'
);

-- ===== Clôture ================================================================
select tests.authenticate_as(:'b_id');
select throws_ok(format('select public.close_poll(%L)', :'poll_id'), 'P0002', null, 'seul l''auteur clôt le sondage');
select tests.authenticate_as(:'a_id');
select public.close_poll(:'poll_id');
select tests.authenticate_as(:'b_id');
select throws_ok(format('select public.vote_poll(%L, array[%L]::uuid[])', :'poll_id', :'pizza'), '22023', null, 'plus de vote après la clôture');

select * from finish();
rollback;
