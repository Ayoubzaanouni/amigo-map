begin;
\ir _helpers.psql

select plan(29);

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
select public.create_event('Week-end', now() + interval '3 days',
  p_invitee_ids => array[:'b_id', :'c_id', :'d_id']::uuid[]) as event_id \gset
select tests.authenticate_as(:'d_id');
select public.respond_to_event(:'event_id', 'declined');

-- ===== Carnet =================================================================
select tests.authenticate_as(:'s_id');
select throws_ok(format('select public.create_expense_book(%L)', :'event_id'), '42501', null, 'un inconnu ne crée pas de carnet');
select tests.authenticate_as(:'d_id');
select throws_ok(format('select public.create_expense_book(%L)', :'event_id'), '42501', null, 'un invité qui a refusé ne crée pas de carnet');

select tests.authenticate_as(:'b_id');
select public.create_expense_book(:'event_id', 'eur') as book_id \gset
select is((select currency from public.get_expense_book(:'event_id')), 'EUR', 'carnet créé (devise normalisée)');
select is(public.create_expense_book(:'event_id'), :'book_id'::uuid, 'un seul carnet par sortie');

-- ===== Dépenses ===============================================================
-- 100,00 € payés par alice pour alice, bruno, chloé : 33,34 / 33,33 / 33,33.
select tests.authenticate_as(:'a_id');
select public.add_expense(:'book_id', 'Courses', 10000, :'a_id', array[:'a_id', :'b_id', :'c_id']::uuid[]) as exp1 \gset
select is((select sum(amount_cents)::bigint from public.expense_shares where expense_id = :'exp1'), 10000::bigint, 'partage égal : la somme des parts égale le montant');
select is((select max(amount_cents) - min(amount_cents) from public.expense_shares where expense_id = :'exp1'), 1::bigint, 'partage égal : écart d''au plus 1 centime');

-- 60,00 € payés par bruno, montants personnalisés : alice 10, chloé 50.
select tests.authenticate_as(:'b_id');
select public.add_expense(:'book_id', 'Essence', 6000, :'b_id', array[:'a_id', :'c_id']::uuid[], array[1000, 5000]::bigint[], 'transport') as exp2 \gset
select is((select amount_cents from public.expense_shares where expense_id = :'exp2' and user_id = :'c_id'), 5000::bigint, 'montants personnalisés enregistrés');

select throws_ok(
  format('select public.add_expense(%L, ''X'', 1000, %L, array[%L, %L]::uuid[], array[100, 100]::bigint[])', :'book_id', :'b_id', :'a_id', :'c_id'),
  '23514', null, 'des montants dont la somme diffère du total sont refusés');
select throws_ok(
  format('select public.add_expense(%L, ''X'', 1000, %L, array[%L]::uuid[])', :'book_id', :'b_id', :'d_id'),
  '42501', null, 'un invité qui a refusé ne peut pas être bénéficiaire');
select throws_ok(
  format('select public.add_expense(%L, ''X'', 1000, %L, array[%L]::uuid[])', :'book_id', :'s_id', :'a_id'),
  '42501', null, 'un inconnu ne peut pas être payeur');
select throws_ok(
  format('select public.add_expense(%L, ''X'', 0, %L, array[%L]::uuid[])', :'book_id', :'b_id', :'a_id'),
  '23514', null, 'un montant nul est refusé');
select throws_ok(
  format('select public.add_expense(%L, ''X'', 1000, %L, ''{}''::uuid[])', :'book_id', :'b_id'),
  '23514', null, 'au moins un bénéficiaire est requis');

-- ===== Soldes =================================================================
-- Le centime restant du partage égal va au premier identifiant (aléatoire ici) :
-- les soldes attendus sont donc calculés à partir des parts réelles.
select share_a from (select amount_cents as share_a from public.expense_shares where expense_id = :'exp1' and user_id = :'a_id') t \gset
select share_b from (select amount_cents as share_b from public.expense_shares where expense_id = :'exp1' and user_id = :'b_id') t \gset
select share_c from (select amount_cents as share_c from public.expense_shares where expense_id = :'exp1' and user_id = :'c_id') t \gset
select is((select balance_cents from public.get_expense_balances(:'book_id') where user_id = :'a_id'), (10000 - :share_a - 1000)::bigint, 'solde d''alice = payé 100 € − sa part − 10 €');
select is((select balance_cents from public.get_expense_balances(:'book_id') where user_id = :'b_id'), (6000 - :share_b)::bigint, 'solde de bruno = payé 60 € − sa part');
select is((select balance_cents from public.get_expense_balances(:'book_id') where user_id = :'c_id'), (-:share_c - 5000)::bigint, 'solde de chloé = − sa part − 50 €');
select is((select sum(balance_cents)::bigint from public.get_expense_balances(:'book_id')), 0::bigint, 'la somme des soldes est nulle');
select is((select total_cents from public.get_expense_book(:'event_id')), 16000::bigint, 'total des dépenses : 160 €');

-- ===== Remboursements =========================================================
select tests.authenticate_as(:'c_id');
select public.add_settlement(:'book_id', :'c_id', :'a_id', (10000 - :share_a - 1000)) as settle1 \gset
select is((select balance_cents from public.get_expense_balances(:'book_id') where user_id = :'a_id'), 0::bigint, 'après remboursement, alice est à l''équilibre');
select is((select balance_cents from public.get_expense_balances(:'book_id') where user_id = :'c_id'), (-(6000 - :share_b))::bigint, 'chloé doit encore à bruno sa part restante');
select throws_ok(format('select public.add_settlement(%L, %L, %L, 100)', :'book_id', :'c_id', :'c_id'), '23514', null, 'on ne se rembourse pas soi-même');
select is((select count(*)::int from public.list_settlements(:'book_id')), 1, 'le remboursement est listé');

-- ===== Modification et suppression ============================================
select tests.authenticate_as(:'a_id');
select lives_ok(format('select public.update_expense(%L, ''Courses bio'', 9000, %L, array[%L, %L]::uuid[])', :'exp1', :'a_id', :'a_id', :'b_id'), 'modification d''une dépense');
select is((select count(*)::int from public.expense_shares where expense_id = :'exp1'), 2, 'les parts sont recalculées');
select lives_ok(format('select public.delete_settlement(%L)', :'settle1'), 'suppression d''un remboursement');

-- ===== Visibilité et intégration ==============================================
select tests.authenticate_as(:'s_id');
select is((select count(*)::int from public.list_expenses(:'book_id')), 0, 'un inconnu ne voit pas les dépenses');
select is((select count(*)::int from public.expenses), 0, 'table des dépenses inaccessible à un inconnu');
select throws_ok(format('select public.delete_expense(%L)', :'exp2'), '42501', null, 'un inconnu ne supprime pas une dépense');

select tests.authenticate_as(:'c_id');
select ok(
  exists(select 1 from public.notifications where type = 'expense_added' and body like '%Essence%50,00 EUR%'),
  'chloé est notifiée de sa part'
);
select ok(
  exists(select 1 from public.list_messages((select id from public.conversations where event_id = :'event_id'))
         where kind = 'system' and body like '%Essence%60,00 EUR%'),
  'la dépense apparaît dans la conversation de la sortie'
);

select * from finish();
rollback;
