-- Admin access with the normal icanspeak.it account (like deutschacademy's ADMIN_EMAILS), and
-- referral links for creators.
--
-- The admin board (icanspeak.it/intern, apps/admin) is static. It signs in with the same Supabase
-- session as the courses and calls the admin_* functions below with the learner's own token.
-- Each function first checks is_admin(): the caller's confirmed email must be in public.admins.
-- Nobody else gets anything, and no service-role key is needed anywhere.
--
-- Referrals (deutschacademy's partner attribution, src/lib/partnerRef.js, ported):
--   * ?ref=<code> on any icanspeak.it page is kept in a first-party cookie (isk_ref, 30 days,
--     first link wins), by packages/ui/src/components/RefCapture.astro.
--   * Each first visit with a valid code counts once: count_referral_visit() (anonymous totals per
--     day, code and course; no user id, no IP).
--   * When a brand-new account signs in (created less than 15 minutes ago), the account page calls
--     claim_referral(): the account is credited to that code, once. Existing accounts never count.
--   * A code is valid only when it is the ref_code of an ACCEPTED creator application.
--
-- Needs 20261124120000_course_progress.sql and 20261205120000_creator_applications.sql first.
-- lern_zaehler_tag (20261129120000) is optional: the overview shows zeros without it.
-- Idempotent. Apply with: psql "$SUPABASE_DB_URL" -f supabase/migrations/20261205130000_admin_and_referrals.sql

-- ------------------------------------------------------------------ admins

create table if not exists public.admins (
  email     text primary key check (email = lower(email)),
  added_at  timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- The super admins, as on deutschacademy (its ADMIN_EMAILS), plus hello@icanspeak.it.
insert into public.admins (email) values
  ('hello@icanspeak.it'), ('hello@deutschacademy.com'), ('kretschmann1988@gmail.com'),
  ('edgarthorben@gmail.com'), ('unit.cloud.team@gmail.com')
on conflict do nothing;

-- The caller's account has a confirmed email that is on the list.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from auth.users u
    join public.admins a on a.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ------------------------------------------------------------------ referrals

alter table public.creator_applications drop constraint if exists creator_applications_ref_code_check;
alter table public.creator_applications add constraint creator_applications_ref_code_check
  check (ref_code is null or ref_code ~ '^[a-z0-9-]{2,30}$');
create unique index if not exists creator_applications_ref_code_key
  on public.creator_applications (ref_code) where ref_code is not null;

create table if not exists public.referrals (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  code        text not null,
  format      text,
  course      text,
  created_at  timestamptz not null default now()
);
create index if not exists referrals_code_idx on public.referrals (code);
alter table public.referrals enable row level security;
revoke all on public.referrals from anon, authenticated;

create table if not exists public.referral_visits (
  day     date not null,
  code    text not null,
  course  text not null,
  visits  int  not null default 0 check (visits >= 0),
  primary key (day, code, course)
);
alter table public.referral_visits enable row level security;
revoke all on public.referral_visits from anon, authenticated;

create or replace function public.ref_code_ok(p_code text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_code ~ '^[a-z0-9-]{2,30}$'
     and exists (select 1 from public.creator_applications where ref_code = p_code and status = 'accepted');
$$;
revoke all on function public.ref_code_ok(text) from public, anon, authenticated;

-- One visit through a creator's link (the browser calls this once, when the cookie is first set).
create or replace function public.count_referral_visit(p_code text, p_course text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c text := lower(trim(coalesce(p_code, '')));
  k text := case when p_course in ('hub', 'english', 'espanol', 'francais', 'portugues', 'italiano', 'linguistics') then p_course else 'other' end;
begin
  if not public.ref_code_ok(c) then return; end if;
  insert into public.referral_visits (day, code, course, visits)
  values ((now() at time zone 'Europe/Berlin')::date, c, k, 1)
  on conflict (day, code, course) do update
    set visits = public.referral_visits.visits + 1
    where public.referral_visits.visits < 100000;  -- a cap, so a script cannot inflate a code forever
end;
$$;
revoke all on function public.count_referral_visit(text, text) from public;
grant execute on function public.count_referral_visit(text, text) to anon, authenticated;

-- Credit the caller's NEW account to a code. Returns true when it was credited now.
create or replace function public.claim_referral(p_code text, p_format text default null, p_course text default null)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  c text := lower(trim(coalesce(p_code, '')));
  f text := case when p_format ~ '^[a-z0-9-]{1,40}$' then p_format end;
  k text := case when p_course in ('hub', 'english', 'espanol', 'francais', 'portugues', 'italiano', 'linguistics') then p_course end;
begin
  if uid is null or not public.ref_code_ok(c) then return false; end if;
  if (select created_at from auth.users where id = uid) < now() - interval '15 minutes' then return false; end if;
  insert into public.referrals (user_id, code, format, course) values (uid, c, f, k)
  on conflict (user_id) do nothing;
  return found;
end;
$$;
revoke all on function public.claim_referral(text, text, text) from public, anon;
grant execute on function public.claim_referral(text, text, text) to authenticated;

-- ------------------------------------------------------------------ admin functions

create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  accounts jsonb;
  providers jsonb;
  days jsonb;
  courses jsonb := '{}'::jsonb;
  practice jsonb := '{}'::jsonb;
  creators jsonb;
  refs jsonb;
  k text;
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;

  select jsonb_build_object(
    'total', count(*),
    'new7', count(*) filter (where created_at > now() - interval '7 days'),
    'new30', count(*) filter (where created_at > now() - interval '30 days'),
    'signedIn7', count(*) filter (where last_sign_in_at > now() - interval '7 days'))
  into accounts from auth.users;

  select coalesce(jsonb_object_agg(p, n), '{}'::jsonb) into providers
  from (select coalesce(raw_app_meta_data->>'provider', 'email') p, count(*) n from auth.users group by 1) x;

  select jsonb_object_agg(d::text, n order by d) into days
  from (
    select g::date d, (select count(*) from auth.users where created_at::date = g::date) n
    from generate_series(current_date - 13, current_date, interval '1 day') g
  ) x;

  begin
    select coalesce(jsonb_object_agg(course, jsonb_build_object(
      'exercises7', e7, 'exercises30', e30, 'minutes30', m30)), '{}'::jsonb)
    into practice
    from (
      select course,
        sum(uebungen) filter (where day > current_date - 7) e7,
        sum(uebungen) e30,
        sum(aktiv_sek) / 60 m30
      from public.lern_zaehler_tag where day > current_date - 30 group by course
    ) x;
  exception when undefined_table then practice := '{}'::jsonb;
  end;

  foreach k in array array['english', 'espanol', 'francais', 'portugues', 'italiano'] loop
    courses := courses || jsonb_build_object(k, jsonb_build_object(
      'learners', (select count(*) from public.course_progress where course = k),
      'active7', (select count(*) from public.course_progress where course = k and updated_at > now() - interval '7 days'),
      'active30', (select count(*) from public.course_progress where course = k and updated_at > now() - interval '30 days'),
      'exercises7', coalesce((practice->k->>'exercises7')::int, 0),
      'exercises30', coalesce((practice->k->>'exercises30')::int, 0),
      'minutes30', coalesce((practice->k->>'minutes30')::int, 0)));
  end loop;

  select jsonb_build_object('total', count(*), 'new', count(*) filter (where status = 'new'), 'accepted', count(*) filter (where status = 'accepted'))
  into creators from public.creator_applications;

  select jsonb_build_object(
    'signups', (select count(*) from public.referrals),
    'signups30', (select count(*) from public.referrals where created_at > now() - interval '30 days'),
    'visits30', (select coalesce(sum(visits), 0) from public.referral_visits where day > current_date - 30))
  into refs;

  return jsonb_build_object(
    'accounts', accounts || jsonb_build_object('providers', providers, 'signupsByDay', days),
    'courses', courses, 'creators', creators, 'referrals', refs);
end;
$$;

create or replace function public.admin_users()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb)
    from (
      select u.id, coalesce(u.email, '') email,
        coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '') name,
        coalesce(u.raw_app_meta_data->>'provider', 'email') provider,
        u.created_at, u.last_sign_in_at,
        u.email_confirmed_at is not null confirmed,
        coalesce(u.banned_until > now(), false) banned,
        (select coalesce(jsonb_agg(jsonb_build_object('course', p.course, 'updated_at', p.updated_at) order by p.updated_at desc), '[]'::jsonb)
           from public.course_progress p where p.user_id = u.id) courses,
        (select r.code from public.referrals r where r.user_id = u.id) ref_code
      from auth.users u
    ) x
  );
end;
$$;

create or replace function public.admin_creators()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(c) || jsonb_build_object(
      'signups', (select count(*) from public.referrals r where r.code = c.ref_code),
      'visits30', (select coalesce(sum(visits), 0) from public.referral_visits v where v.code = c.ref_code and v.day > current_date - 30),
      'visits', (select coalesce(sum(visits), 0) from public.referral_visits v where v.code = c.ref_code))
      order by c.created_at desc), '[]'::jsonb)
    from public.creator_applications c
  );
end;
$$;

create or replace function public.admin_update_creator(p_id uuid, p_status text, p_note text, p_ref_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.creator_applications;
  code text := nullif(lower(trim(coalesce(p_ref_code, ''))), '');
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  if p_status not in ('new', 'contacted', 'accepted', 'declined') then raise exception 'unknown status'; end if;
  if code is not null and code !~ '^[a-z0-9-]{2,30}$' then raise exception 'ref code: 2-30 of a-z, 0-9 and -'; end if;
  update public.creator_applications
    set status = p_status, note = nullif(left(coalesce(p_note, ''), 3000), ''), ref_code = code, updated_at = now()
    where id = p_id
    returning * into rec;
  if not found then raise exception 'application not found'; end if;
  return to_jsonb(rec);
exception when unique_violation then
  raise exception 'ref code "%" is already used by another creator', code;
end;
$$;

-- Which tables exist (the status page): name → true/false.
create or replace function public.admin_tables()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  return (
    select jsonb_object_agg(t, to_regclass('public.' || t) is not null)
    from unnest(array['course_progress', 'lern_zaehler_tag', 'creator_applications', 'admins', 'referrals', 'referral_visits']) t
  );
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['admin_overview()', 'admin_users()', 'admin_creators()', 'admin_update_creator(uuid, text, text, text)', 'admin_tables()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
