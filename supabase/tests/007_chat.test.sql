begin;
\ir _helpers.psql

select plan(22);

select tests.create_user('organizer') as org_id \gset
select tests.create_user('guest') as guest_id \gset
select tests.create_user('late') as late_id \gset
select tests.create_user('stranger') as stranger_id \gset

select tests.authenticate_as(:'org_id');
select public.send_friend_request(:'guest_id');
select public.send_friend_request(:'late_id');
select tests.authenticate_as(:'guest_id');
select public.respond_friend_request(:'org_id', true);
select tests.authenticate_as(:'late_id');
select public.respond_friend_request(:'org_id', true);

-- ===== Création automatique ===================================================
select tests.authenticate_as(:'org_id');
select public.create_event('Pique-nique', now() + interval '2 days', p_invitee_ids => array[:'guest_id']::uuid[]) as event_id \gset
select id as conv_id from public.conversations where event_id = :'event_id' \gset
select ok(:'conv_id' is not null, 'une conversation est créée avec la sortie');
select is((select count(*)::int from public.conversation_members where conversation_id = :'conv_id'), 2, 'organisateur et invité sont membres');
select is((select title from public.conversations where id = :'conv_id'), 'Pique-nique', 'la conversation porte le nom de la sortie');

-- Un invité ajouté plus tard rejoint la conversation.
select public.invite_to_event(:'event_id', array[:'late_id']::uuid[]);
select is((select count(*)::int from public.conversation_members where conversation_id = :'conv_id'), 3, 'un nouvel invité rejoint la conversation');

-- ===== Messages ===============================================================
select lives_ok(format('select public.send_message(%L, ''Qui apporte quoi ?'')', :'conv_id'), 'l''organisateur écrit');
select tests.authenticate_as(:'guest_id');
select lives_ok(format('select public.send_message(%L, ''Moi le dessert'')', :'conv_id'), 'un invité écrit');
select is(
  (select count(*)::int from public.list_messages(:'conv_id') where kind <> 'system'),
  2,
  'un membre lit les messages'
);
select is(
  (select sender_name from public.list_messages(:'conv_id') where body = 'Qui apporte quoi ?'),
  'organizer',
  'le nom de l''auteur est visible par les membres'
);
select throws_ok(format('select public.send_message(%L, ''   '')', :'conv_id'), '23514', null, 'un message vide est refusé');

-- Réponse à la sortie → message système.
select public.respond_to_event(:'event_id', 'accepted');
select is(
  (select count(*)::int from public.list_messages(:'conv_id') where kind = 'system' and body = 'guest participe à la sortie.'),
  1,
  'la réponse apparaît dans la conversation'
);

-- ===== Non-lus et notifications ==============================================
-- (now() est figé dans une transaction : on simule une dernière lecture passée.)
select tests.clear_authentication();
update public.conversation_members set last_read_at = now() - interval '1 hour'
where conversation_id = :'conv_id' and user_id = :'late_id';
select tests.authenticate_as(:'late_id');
select is((select unread_count from public.list_my_conversations() where id = :'conv_id'), 2, 'deux messages non lus');
select public.mark_conversation_read(:'conv_id');
select is((select unread_count from public.list_my_conversations() where id = :'conv_id'), 0, 'marquer comme lu');
select is(
  (select count(*)::int from public.notifications where type = 'chat_message' and data->>'conversationId' = :'conv_id'),
  1,
  'une seule notification non lue par conversation (pas de spam)'
);

-- Sourdine.
update public.conversation_members set muted = true where conversation_id = :'conv_id' and user_id = auth.uid();
delete from public.notifications where type = 'chat_message';
select tests.authenticate_as(:'org_id');
select public.send_message(:'conv_id', 'Rendez-vous à midi');
select tests.authenticate_as(:'late_id');
select is((select count(*)::int from public.notifications where type = 'chat_message'), 0, 'aucune notification en sourdine');

-- ===== Isolement ==============================================================
select tests.authenticate_as(:'stranger_id');
select is((select count(*)::int from public.messages where conversation_id = :'conv_id'), 0, 'un inconnu ne lit pas les messages');
select is((select count(*)::int from public.list_messages(:'conv_id')), 0, 'list_messages ne révèle rien à un inconnu');
select throws_ok(format('select public.send_message(%L, ''Intrus'')', :'conv_id'), '42501', null, 'un inconnu ne peut pas écrire');
select throws_ok(
  format('insert into public.messages (conversation_id, sender_id, body) values (%L, %L, ''x'')', :'conv_id', :'stranger_id'),
  '42501', null, 'insertion directe interdite'
);

-- ===== Suppression de message =================================================
select tests.authenticate_as(:'guest_id');
select id as guest_msg from public.messages where body = 'Moi le dessert' \gset
select tests.authenticate_as(:'org_id');
select throws_ok(format('select public.delete_message(%L)', :'guest_msg'), 'P0002', null, 'on ne supprime pas le message d''un autre');
select tests.authenticate_as(:'guest_id');
select lives_ok(format('select public.delete_message(%L)', :'guest_msg'), 'l''auteur supprime son message');
select is((select body from public.messages where id = :'guest_msg'), null, 'le contenu supprimé est effacé');

-- ===== Cycle de vie ===========================================================
select tests.authenticate_as(:'org_id');
select public.delete_event(:'event_id');
select tests.clear_authentication();
select is((select count(*)::int from public.conversations where id = :'conv_id'), 0, 'supprimer la sortie supprime la conversation');

select * from finish();
rollback;
