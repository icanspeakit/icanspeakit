-- Practice counter: how much is practised in each course, for everyone together.
-- Port of deutschacademy supabase/migrations/20261106180000_lern_zaehler.sql (76b341aa).
--
-- Anonymous totals per Berlin day, course and area: no user id, no IP, no content.
--
-- DIFFERENT FROM UPSTREAM (read before applying):
--   * A `course` column (the courses' storage suffixes, as in course_progress): every course
--     counts and shows its own numbers.
--   * The icanspeak course apps are static Workers with no server code, so there is no route
--     with the service-role key in between: the browser calls both functions with the public
--     anon key (packages/learn/src/lernZaehler.js). That is why execute is granted to anon and
--     authenticated here. The upstream route accepted any anonymous POST too, so the guard is
--     the same: zaehle_lernen() checks plausibility itself and refuses once a course's area
--     reaches its daily cap (upstream's numbers, per course). lern_zaehler_summe() returns
--     totals only. The table itself stays closed to anon and authenticated.
--
-- Starts at 0 (upstream decision, Tier 0 option A): no seed row.
-- Nothing is sent until a course sets features.lernZaehler (packages/core/src/course.js).
--
-- Idempotent. Apply with: psql "$SUPABASE_DB_URL" -f supabase/migrations/20261129120000_lern_zaehler.sql

create table if not exists public.lern_zaehler_tag (
  day       date   not null,
  course    text   not null check (course in ('english', 'espanol', 'francais', 'portugues', 'portugues-brasil', 'italiano')),
  bereich   text   not null,
  uebungen  int    not null default 0 check (uebungen >= 0),
  richtig   int    not null default 0 check (richtig >= 0),
  gesamt    int    not null default 0 check (gesamt >= 0),
  aktiv_sek bigint not null default 0 check (aktiv_sek >= 0),
  primary key (day, course, bereich)
);

alter table public.lern_zaehler_tag enable row level security;
revoke all on public.lern_zaehler_tag from public, anon, authenticated;

create or replace function public.zaehle_lernen(p_course text, p_bereich text, p_richtig int, p_gesamt int, p_sek int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day     date := (now() at time zone 'Europe/Berlin')::date;
  v_spiel   boolean := p_bereich = 'spiel';
  v_changed int;
begin
  -- Keep in step with packages/learn/src/lernZaehlerRegeln.js.
  if p_course is null or p_bereich is null or p_richtig is null or p_gesamt is null or p_sek is null then return false; end if;
  if p_course not in ('english', 'espanol', 'francais', 'portugues', 'portugues-brasil', 'italiano') then return false; end if;
  if p_bereich not in ('grammatik', 'wortschatz', 'fuehrerschein', 'hoeren', 'lesen', 'kultur', 'schreiben',
                       'sprechen', 'aussprache', 'pruefung', 'kartenset', 'sonst', 'spiel') then
    return false;
  end if;
  if p_richtig < 0 or p_richtig > p_gesamt or p_gesamt > 200 or p_sek < 0 then return false; end if;
  if v_spiel then
    if p_gesamt <> 0 or p_sek > 1800 then return false; end if;
  else
    -- An exercise counts from its first answer on.
    if p_gesamt < 1 or p_sek > least(p_gesamt * 60, 1800) then return false; end if;
  end if;

  insert into lern_zaehler_tag as t (day, course, bereich, uebungen, richtig, gesamt, aktiv_sek)
  values (v_day, p_course, p_bereich, 1, p_richtig, p_gesamt, p_sek)
  on conflict (day, course, bereich) do update
    set uebungen  = t.uebungen + 1,
        richtig   = t.richtig + excluded.richtig,
        gesamt    = t.gesamt + excluded.gesamt,
        aktiv_sek = t.aktiv_sek + excluded.aktiv_sek
    where t.uebungen < 2500 and t.gesamt + excluded.gesamt <= 70000;
  get diagnostics v_changed = row_count;
  return v_changed > 0;
end;
$$;

revoke all on function public.zaehle_lernen(text, text, int, int, int) from public;
grant execute on function public.zaehle_lernen(text, text, int, int, int) to anon, authenticated, service_role;

create or replace function public.lern_zaehler_summe(p_course text)
returns table (
  uebungen bigint, richtig bigint, gesamt bigint, aktiv_sek bigint,
  heute_uebungen bigint, heute_richtig bigint, heute_gesamt bigint, heute_aktiv_sek bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(sum(t.uebungen), 0)::bigint,
    coalesce(sum(t.richtig), 0)::bigint,
    coalesce(sum(t.gesamt), 0)::bigint,
    coalesce(sum(t.aktiv_sek), 0)::bigint,
    coalesce(sum(t.uebungen) filter (where t.day = (now() at time zone 'Europe/Berlin')::date), 0)::bigint,
    coalesce(sum(t.richtig) filter (where t.day = (now() at time zone 'Europe/Berlin')::date), 0)::bigint,
    coalesce(sum(t.gesamt) filter (where t.day = (now() at time zone 'Europe/Berlin')::date), 0)::bigint,
    coalesce(sum(t.aktiv_sek) filter (where t.day = (now() at time zone 'Europe/Berlin')::date), 0)::bigint
  from public.lern_zaehler_tag t
  where t.course = p_course;
$$;

revoke all on function public.lern_zaehler_summe(text) from public;
grant execute on function public.lern_zaehler_summe(text) to anon, authenticated, service_role;
