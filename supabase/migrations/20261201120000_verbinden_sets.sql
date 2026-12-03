-- Connect (Verbinden): a teacher's own sets (the builder at /<teachers>/<connect> of each course),
-- opened by students with a short class code at /<games>/<connect>?set=CODE.
-- Engine: packages/games/src/verbinden/ (daten.js, teilen.js). Port of deutschacademy
-- supabase/migrations/20261115120000_verbinden_sets.sql, plus a `kurs` column: one Supabase project
-- serves all five courses, a set belongs to the course it was made in and a code opens only there.
--
-- WRITTEN, NOT APPLIED (port-verbinden, 2026-12-01). The course sites also still run the offline
-- stand-in for Supabase (apps/<course>/src/lib/backend.js); until both change, the builder says
-- "Saving doesn't work yet" and teachers share sets by link, QR code and printout.
--
-- Same pattern as the other owner tables (owner-only rows, size caps, limit per teacher) and a code
-- made in the database; students never touch the table:
--   - The teacher does everything on their own rows (RLS by owner).
--   - A student needs no account: verbinden_laden(code, kurs) returns title, level, kind and content
--     of the set behind a code, and nothing about the owner. anon and authenticated may call it.
--   - `inhalt` is the compact form of teilen.js (kompakt()):
--       art 'paare'  : { "p": [[left, right, why?], ...], "i": instruction, "a": "z" }
--       art 'punkte' : { "f": [word, ...], "b": picture id, "i": instruction, "a": "p" }
--     The page rebuilds every set with leseSet(), text only; the database only checks shape and size.
--
-- Limits: 60 sets per teacher (all courses together), 24 KB per set.
--
-- Idempotent. Apply with: psql "$SUPABASE_DB_URL" -f supabase/migrations/20261201120000_verbinden_sets.sql

-- ── Code generator (no 0/O, 1/I/L) ──────────────────────────────────────────────────────
create or replace function public.verbinden_neuer_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea;
  c text;
begin
  loop
    b := uuid_send(gen_random_uuid());
    c := '';
    for i in 0..5 loop
      c := c || substr(abc, get_byte(b, i) % 31 + 1, 1);
    end loop;
    exit when not exists (select 1 from public.verbinden_sets s where s.code = c);
  end loop;
  return c;
end $$;

-- ── Table ────────────────────────────────────────────────────────────────────────────────
create table if not exists public.verbinden_sets (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kurs        text not null check (kurs in ('en', 'es', 'fr', 'it', 'pt')),
  titel       text not null check (char_length(titel) between 1 and 80),
  niveau      text check (niveau is null or niveau in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  art         text not null check (art in ('paare', 'punkte')),
  inhalt      jsonb not null check (
                jsonb_typeof(inhalt) = 'object'
                and pg_column_size(inhalt) <= 24000),
  code        text not null unique default public.verbinden_neuer_code()
              check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists verbinden_sets_owner_idx on public.verbinden_sets (owner, kurs, updated_at desc);

alter table public.verbinden_sets enable row level security;

drop policy if exists "verbinden_sets: own rows" on public.verbinden_sets;
create policy "verbinden_sets: own rows" on public.verbinden_sets
  for all to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()));

-- No direct access for signed-out visitors: they come in through verbinden_laden().
revoke all on public.verbinden_sets from anon;
grant select, delete on public.verbinden_sets to authenticated;
-- The code is made here; a client can't set or change it, nor hand a set to another owner or course.
revoke insert, update on public.verbinden_sets from authenticated;
grant insert (kurs, titel, niveau, art, inhalt) on public.verbinden_sets to authenticated;
grant update (titel, niveau, art, inhalt) on public.verbinden_sets to authenticated;

create or replace function public.verbinden_sets_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.owner := old.owner;
  new.kurs := old.kurs;
  new.code := old.code;
  return new;
end $$;
drop trigger if exists verbinden_sets_touch on public.verbinden_sets;
create trigger verbinden_sets_touch before update on public.verbinden_sets
  for each row execute function public.verbinden_sets_touch();

-- 60 sets per teacher.
create or replace function public.verbinden_sets_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.verbinden_sets s where s.owner = new.owner) >= 60 then
    raise exception 'verbinden_sets_limit';
  end if;
  return new;
end $$;
drop trigger if exists verbinden_sets_limit on public.verbinden_sets;
create trigger verbinden_sets_limit before insert on public.verbinden_sets
  for each row execute function public.verbinden_sets_limit();

-- ── What a phone may do ──────────────────────────────────────────────────────────────────
-- The set behind a code in this course: title, level, kind, content. Nothing about the owner.
-- Null for an unknown code or a code of another course.
create or replace function public.verbinden_laden(p_code text, p_kurs text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('titel', s.titel, 'niveau', s.niveau, 'art', s.art, 'inhalt', s.inhalt)
  from public.verbinden_sets s
  where s.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
    and s.kurs = p_kurs;
$$;

revoke all on function public.verbinden_laden(text, text) from public;
grant execute on function public.verbinden_laden(text, text) to anon, authenticated;
revoke all on function public.verbinden_neuer_code() from public, anon;
-- The column default calls the generator as the inserting role.
grant execute on function public.verbinden_neuer_code() to authenticated;
