-- Brazilian Portuguese (icanspeak.it/portugues-brasil/) as a course name of its own.
--
-- The site went live on 2026-12-18, but every check on a course name only knew the first five, so
-- its progress, practice days, exercise counts, reports and tutor profiles were refused.
--
-- Works on what is in the database rather than on copies of the older migrations: every CHECK
-- constraint and function in `public` that lists 'portugues' among the courses gets
-- 'portugues-brasil' after it. It only widens the lists: no row, grant or policy changes.
--
-- Apply BEFORE deploying the sites that send the new name (packages/core/src/courseStorage.js).
-- Idempotent. Apply with: psql "$SUPABASE_DB_URL" -f supabase/migrations/20261219120000_portuguese_brasil.sql
-- (or paste it into the Supabase SQL editor).

do $migration$
declare
  r record;
begin
  for r in
    select c.conrelid::regclass as tbl, c.conname, pg_get_constraintdef(c.oid) as def
    from pg_constraint c
    where c.connamespace = 'public'::regnamespace and c.contype = 'c'
      and pg_get_constraintdef(c.oid) like '%''portugues''::text%'
      and pg_get_constraintdef(c.oid) not like '%''portugues-brasil''%'
  loop
    execute format('alter table %s drop constraint %I, add constraint %I %s', r.tbl, r.conname, r.conname,
      replace(r.def, '''portugues''::text', '''portugues''::text, ''portugues-brasil''::text'));
    raise notice 'constraint % on %', r.conname, r.tbl;
  end loop;

  for r in
    select p.oid::regprocedure as fn, pg_get_functiondef(p.oid) as def
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
      and p.prosrc like '%''portugues'', ''italiano''%'
      and p.prosrc not like '%''portugues-brasil''%'
  loop
    execute replace(r.def, '''portugues'', ''italiano''', '''portugues'', ''portugues-brasil'', ''italiano''');
    raise notice 'function %', r.fn;
  end loop;
end
$migration$;
