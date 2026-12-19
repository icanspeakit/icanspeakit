-- A signed-in learner's practice per course and day: active seconds, right answers, answers.
-- Port of deutschacademy supabase/migrations/20261106190000_lern_tage.sql (fc5a8650), with a
-- `course` column: each icanspeak course keeps its own progress (as in course_progress).
-- The browser keeps the same numbers in localStorage (packages/learn/src/progress.js, `tage`) and
-- merges them here from the progress page (packages/learn/src/lernTageSync.js), so they follow the
-- account to another device. Personal data: own rows only (RLS), gone with the account (cascade).
-- Nothing is read or written until a course sets features.lernZaehler.
--
-- Idempotent. Apply with: psql "$SUPABASE_DB_URL" -f supabase/migrations/20261129120100_lern_tage.sql

create table if not exists public.lern_tage (
  user_id    uuid not null references auth.users (id) on delete cascade,
  course     text not null check (course in ('english', 'espanol', 'francais', 'portugues', 'portugues-brasil', 'italiano')),
  day        date not null,
  aktiv_sek  int  not null default 0 check (aktiv_sek between 0 and 86400),
  richtig    int  not null default 0 check (richtig >= 0),
  antworten  int  not null default 0 check (antworten >= richtig and antworten <= 100000),
  updated_at timestamptz not null default now(),
  primary key (user_id, course, day)
);

alter table public.lern_tage enable row level security;
revoke all on public.lern_tage from public, anon, authenticated;
grant select, insert, update on public.lern_tage to authenticated;

drop policy if exists lern_tage_select on public.lern_tage;
create policy lern_tage_select on public.lern_tage for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists lern_tage_insert on public.lern_tage;
create policy lern_tage_insert on public.lern_tage for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists lern_tage_update on public.lern_tage;
create policy lern_tage_update on public.lern_tage for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
