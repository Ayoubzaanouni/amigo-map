begin;
\ir _helpers.psql

select plan(9);

select tests.create_user('demo') as d_id \gset
select tests.create_user('regular') as r_id \gset
insert into public.locked_accounts (user_id) values (:'d_id');

-- ===== Aucun accès depuis l'API ===============================================
select tests.authenticate_as(:'d_id');
select throws_ok('select * from public.locked_accounts', '42501', null, 'liste des comptes verrouillés illisible');
select tests.clear_authentication();

-- ===== Identifiants figés =====================================================
select throws_ok(
  format($$update auth.users set encrypted_password = 'x' where id = %L$$, :'d_id'),
  '42501', null, 'mot de passe non modifiable'
);
select throws_ok(
  format($$update auth.users set email = 'pirate@test.local' where id = %L$$, :'d_id'),
  '42501', null, 'e-mail non modifiable'
);
select throws_ok(
  format($$update auth.users set email_change = 'pirate@test.local' where id = %L$$, :'d_id'),
  '42501', null, 'demande de changement d''e-mail refusée'
);
select throws_ok(
  format($$update auth.users set phone = '33600000000' where id = %L$$, :'d_id'),
  '42501', null, 'téléphone non modifiable'
);
select lives_ok(
  format($$update auth.users set last_sign_in_at = now(), recovery_token = 'abc' where id = %L$$, :'d_id'),
  'la connexion met toujours à jour le compte'
);

-- ===== Suppression =============================================================
select throws_ok(format('delete from auth.users where id = %L', :'d_id'), '42501', null, 'compte verrouillé non supprimable');
select lives_ok(format('delete from auth.users where id = %L', :'r_id'), 'un compte ordinaire reste supprimable');
select lives_ok(
  format($$update auth.users set encrypted_password = 'y' where id = %L$$, :'r_id'),
  'aucun effet sur les autres comptes'
);

select * from finish();
rollback;
