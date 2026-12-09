begin;
\ir _helpers.psql

select plan(21);

-- Préparation --------------------------------------------------------------
select tests.create_user('lea', 'Léa') as lea_id \gset
select tests.create_user('marc', 'Marc') as marc_id \gset
select tests.create_user('nina', 'Nina') as nina_id \gset
update public.profiles set profile_visibility = 'public' where id = :'nina_id';

-- Structure ----------------------------------------------------------------
select has_table('public', 'profiles', 'la table profiles existe');
select is(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  true,
  'la RLS est activée sur profiles'
);

-- Création automatique à l'inscription --------------------------------------
select is(
  (select username::text from public.profiles where id = :'lea_id'),
  'lea',
  'le profil est créé avec le pseudo demandé'
);
select is(
  (select profile_visibility::text from public.profiles where id = :'lea_id'),
  'private',
  'le profil est privé par défaut'
);
select tests.create_user('lea', 'Autre Léa') as dup_id \gset
select matches(
  (select username::text from public.profiles where id = :'dup_id'),
  '^amigo_[0-9a-f]{12}$',
  'un pseudo déjà pris est remplacé par un pseudo généré'
);
select tests.create_user('LEA', 'Léa majuscule') as upper_id \gset
select matches(
  (select username::text from public.profiles where id = :'upper_id'),
  '^amigo_[0-9a-f]{12}$',
  'un pseudo pris avec une casse différente est aussi remplacé (pas d''échec d''inscription)'
);

-- Lecture ------------------------------------------------------------------
select tests.authenticate_as(:'lea_id');
select is(
  (select count(*)::int from public.profiles where id = :'lea_id'),
  1,
  'un utilisateur lit son propre profil'
);
select is(
  (select count(*)::int from public.profiles where id = :'marc_id'),
  0,
  'un profil privé sans relation est invisible'
);
select is(
  (select count(*)::int from public.profiles where id = :'nina_id'),
  1,
  'un profil public est visible par les utilisateurs connectés'
);

-- Recherche par pseudo -----------------------------------------------------
select is(
  (select display_name from public.find_profile_by_username('MARC')),
  'Marc',
  'un profil privé est trouvable par pseudo exact (insensible à la casse)'
);
select is(
  (select count(*)::int from public.find_profile_by_username('mar')),
  0,
  'la recherche par pseudo n''accepte que la correspondance exacte'
);
select ok(not public.is_username_available('marc'), 'un pseudo pris est indisponible');
select ok(not public.is_username_available('MARC'), 'la disponibilité ignore la casse');
select ok(public.is_username_available('lea'), 'son propre pseudo reste disponible pour soi');
select ok(not public.is_username_available('a b'), 'un pseudo invalide est indisponible');

-- Modification -------------------------------------------------------------
update public.profiles set bio = 'Bonjour' where id = :'lea_id';
select is(
  (select bio from public.profiles where id = :'lea_id'),
  'Bonjour',
  'un utilisateur modifie son propre profil'
);

update public.profiles set bio = 'Piraté' where id = :'nina_id';
select tests.clear_authentication();
select is(
  (select bio from public.profiles where id = :'nina_id'),
  null,
  'un utilisateur ne peut pas modifier le profil d''un autre'
);

select tests.authenticate_as(:'lea_id');
select throws_ok(
  format('update public.profiles set id = %L where id = %L', gen_random_uuid(), :'lea_id'),
  '42501',
  null,
  'l''identifiant du profil n''est pas modifiable'
);
select throws_ok(
  format('update public.profiles set bio = repeat(''x'', 161) where id = %L', :'lea_id'),
  '23514',
  null,
  'la bio est limitée à 160 caractères'
);
select throws_ok(
  format('update public.profiles set avatar_path = %L where id = %L', :'marc_id' || '/photo.jpg', :'lea_id'),
  '23514',
  null,
  'l''avatar doit être dans le dossier de l''utilisateur'
);

-- Visiteur non connecté ----------------------------------------------------
select tests.authenticate_as_anon();
select throws_ok(
  'select * from public.profiles',
  '42501',
  null,
  'un visiteur non connecté ne peut pas lire les profils'
);

select * from finish();
rollback;
