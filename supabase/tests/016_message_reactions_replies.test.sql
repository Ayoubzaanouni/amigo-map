begin;
\ir _helpers.psql

select plan(19);

select tests.create_user('alice') as a_id \gset
select tests.create_user('bruno') as b_id \gset
select tests.create_user('stranger') as s_id \gset

select tests.authenticate_as(:'a_id');
select public.send_friend_request(:'b_id');
select tests.authenticate_as(:'b_id');
select public.respond_friend_request(:'a_id', true);

select tests.authenticate_as(:'a_id');
select public.get_or_create_direct_conversation(:'b_id') as dm \gset
select public.send_message(:'dm', 'On se voit ce soir ?') as m1 \gset

-- ===== Réactions ==============================================================
select tests.authenticate_as(:'b_id');
select is(public.toggle_message_reaction(:'m1', '👍'), '👍', 'réaction ajoutée');
select isnt((select reactions_updated_at from public.messages where id = :'m1'), null, 'le message est touché pour le temps réel');
select is(
  (select reactions from public.list_messages(:'dm') where id = :'m1'),
  '[{"emoji": "👍", "count": 1, "mine": true}]'::jsonb,
  'réaction agrégée et marquée comme la sienne'
);
select is(public.toggle_message_reaction(:'m1', '❤️'), '❤️', 'un autre emoji remplace la réaction');
select is((select count(*)::int from public.message_reactions where message_id = :'m1'), 1, 'une seule réaction par personne');
select is(public.toggle_message_reaction(:'m1', '❤️'), null, 'le même emoji retire la réaction');
select is((select reactions from public.list_messages(:'dm') where id = :'m1'), '[]'::jsonb, 'plus de réaction');

select public.toggle_message_reaction(:'m1', '🎉');
select tests.authenticate_as(:'a_id');
select public.toggle_message_reaction(:'m1', '🎉');
select is(
  (select reactions from public.list_messages(:'dm') where id = :'m1'),
  '[{"emoji": "🎉", "count": 2, "mine": true}]'::jsonb,
  'les réactions identiques sont comptées ensemble'
);

select throws_ok(format('select public.toggle_message_reaction(%L, '''')', :'m1'), '22023', null, 'emoji vide refusé');
select throws_ok(format('select public.toggle_message_reaction(%L, %L)', :'m1', repeat('x', 17)), '22023', null, 'emoji trop long refusé');

select tests.authenticate_as(:'s_id');
select throws_ok(format('select public.toggle_message_reaction(%L, ''👍'')', :'m1'), 'P0002', null, 'un inconnu ne peut pas réagir');
select is((select count(*)::int from public.message_reactions), 0, 'un inconnu ne voit pas les réactions (RLS)');

-- Message système : pas de réaction.
select tests.authenticate_as(:'a_id');
select public.create_event('Ciné', now() + interval '1 day') as ev_id \gset
select id as sys_id from public.messages where kind = 'system' and conversation_id = (select id from public.conversations where event_id = :'ev_id') limit 1 \gset
select throws_ok(format('select public.toggle_message_reaction(%L, ''👍'')', :'sys_id'), '22023', null, 'pas de réaction sur un message système');

-- ===== Réponses ===============================================================
select tests.authenticate_as(:'b_id');
select public.send_message(:'dm', 'Oui, 20 h !', null, :'m1') as m2 \gset
select is(
  (select row(reply_to_id, reply_kind::text, reply_body) from public.list_messages(:'dm') where id = :'m2'),
  row(:'m1'::uuid, 'text'::text, 'On se voit ce soir ?'::text),
  'la réponse cite le message'
);
select is(
  (select reply_sender_name from public.list_messages(:'dm') where id = :'m2'),
  (select display_name from public.profiles where id = :'a_id'),
  'avec le nom de son auteur'
);
select throws_ok(
  format('select public.send_message(%L, ''hors sujet'', null, %L)', :'dm', :'sys_id'),
  '22023', null, 'impossible de citer un message d''une autre conversation'
);

-- Message cité supprimé : citation indisponible, réactions retirées.
select tests.authenticate_as(:'a_id');
select public.delete_message(:'m1');
select is(
  (select row(reply_to_id, reply_body, reply_sender_name) from public.list_messages(:'dm') where id = :'m2'),
  row(:'m1'::uuid, null::text, null::text),
  'le contenu d''un message cité supprimé n''est plus renvoyé'
);
select is((select count(*)::int from public.message_reactions where message_id = :'m1'), 0, 'supprimer un message retire ses réactions');
select throws_ok(format('select public.toggle_message_reaction(%L, ''👍'')', :'m1'), '22023', null, 'pas de réaction sur un message supprimé');

select * from finish();
rollback;
