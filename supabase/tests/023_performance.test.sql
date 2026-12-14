begin;
\ir _helpers.psql

select plan(2);

-- Aucune clé étrangère sans index (colonne de tête).
select is(
  (select count(*)::int
   from pg_constraint c
   where c.contype = 'f' and c.connamespace = 'public'::regnamespace
     and not exists (
       select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1]
     )),
  0,
  'toutes les clés étrangères sont indexées'
);

-- Aucune politique n'évalue auth.uid() ligne par ligne.
select is(
  (select count(*)::int from pg_policies
   where schemaname = 'public'
     and (coalesce(qual, '') ~ 'auth\.uid\(\)' and coalesce(qual, '') !~ 'SELECT auth\.uid\(\)'
       or coalesce(with_check, '') ~ 'auth\.uid\(\)' and coalesce(with_check, '') !~ 'SELECT auth\.uid\(\)')),
  0,
  'auth.uid() est toujours enveloppé dans un select'
);

select * from finish();
rollback;
