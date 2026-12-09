begin;
\ir _helpers.psql

select plan(5);

select tests.create_user('lea') as lea_id \gset
select tests.create_user('marc') as marc_id \gset

select is(
  (select public from storage.buckets where id = 'avatars'),
  true,
  'le bucket avatars existe'
);
select is(
  (select file_size_limit from storage.buckets where id = 'avatars'),
  2097152::bigint,
  'les avatars sont limités à 2 Mo'
);

select tests.authenticate_as(:'lea_id');

select lives_ok(
  format(
    'insert into storage.objects (bucket_id, name, owner_id) values (''avatars'', %L, %L)',
    :'lea_id' || '/avatar.jpg', :'lea_id'
  ),
  'un utilisateur dépose un fichier dans son dossier'
);
select throws_ok(
  format(
    'insert into storage.objects (bucket_id, name, owner_id) values (''avatars'', %L, %L)',
    :'marc_id' || '/avatar.jpg', :'lea_id'
  ),
  '42501',
  null,
  'un utilisateur ne peut pas écrire dans le dossier d''un autre'
);

select tests.clear_authentication();
insert into storage.objects (bucket_id, name, owner_id)
values ('avatars', :'marc_id' || '/avatar.jpg', :'marc_id');
select tests.authenticate_as(:'lea_id');
select is(
  (select count(*)::int from storage.objects where bucket_id = 'avatars' and name like :'marc_id' || '/%'),
  0,
  'un utilisateur ne peut pas lister le dossier d''un autre'
);

select * from finish();
rollback;
