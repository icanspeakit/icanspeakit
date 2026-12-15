-- Per-post creator links and a private numbers page for each creator.
--
--   * icanspeak.it/go/?r=<code>&p=<post>&c=<course> (apps/hub/public/go/index.html) counts one visit
--     per post and browser with count_referral_post_visit(), sets the isk_ref cookie as
--     "<code>.<post>" (first link wins, as before) and forwards to the course. A new account then
--     lands in public.referrals with format = <post>, so sign-ups are known per post too.
--   * icanspeak.it/me/#<stats_key> (apps/hub/public/me/index.html) shows a creator their own
--     numbers through creator_stats(<stats_key>): no login, the key is the secret (32 hex
--     characters, one per creator, shown to admins on icanspeak.it/intern/creators).
--   * admin_add_creator(): creators who come through WhatsApp, added straight as "accepted".
--
-- Needs 20261205120000_creator_applications.sql and 20261205130000_admin_and_referrals.sql first.
-- Idempotent. Apply with: psql "$SUPABASE_DB_URL" -f supabase/migrations/20261206120000_creator_posts.sql
-- (or paste it into the Supabase SQL editor).

-- ------------------------------------------------------------------ private key per creator

alter table public.creator_applications add column if not exists stats_key text;
update public.creator_applications set stats_key = replace(gen_random_uuid()::text, '-', '') where stats_key is null;
alter table public.creator_applications alter column stats_key set default replace(gen_random_uuid()::text, '-', '');
alter table public.creator_applications alter column stats_key set not null;
create unique index if not exists creator_applications_stats_key_key on public.creator_applications (stats_key);

-- ------------------------------------------------------------------ visits per post

create table if not exists public.referral_post_visits (
  day     date not null,
  code    text not null,
  post    text not null default '',
  course  text not null,
  visits  int  not null default 0 check (visits >= 0),
  primary key (day, code, post, course)
);
alter table public.referral_post_visits enable row level security;
revoke all on public.referral_post_visits from anon, authenticated;

-- One visit through a creator's post link. Also adds to the per-code totals the admin shows.
create or replace function public.count_referral_post_visit(p_code text, p_post text, p_course text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c text := lower(trim(coalesce(p_code, '')));
  p text := case when lower(trim(coalesce(p_post, ''))) ~ '^[a-z0-9-]{1,40}$' then lower(trim(p_post)) else '' end;
  k text := case when p_course in ('hub', 'english', 'espanol', 'francais', 'portugues', 'italiano', 'linguistics') then p_course else 'other' end;
begin
  if not public.ref_code_ok(c) then return; end if;
  insert into public.referral_post_visits (day, code, post, course, visits)
  values ((now() at time zone 'Europe/Berlin')::date, c, p, k, 1)
  on conflict (day, code, post, course) do update
    set visits = public.referral_post_visits.visits + 1
    where public.referral_post_visits.visits < 100000;
  perform public.count_referral_visit(c, k);
end;
$$;
revoke all on function public.count_referral_post_visit(text, text, text) from public;
grant execute on function public.count_referral_post_visit(text, text, text) to anon, authenticated;

-- ------------------------------------------------------------------ the creator's own numbers

create or replace function public.creator_stats(p_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  a public.creator_applications;
begin
  if coalesce(p_key, '') !~ '^[a-f0-9]{32}$' then return null; end if;
  select * into a from public.creator_applications
    where stats_key = p_key and status = 'accepted' and ref_code is not null;
  if not found then return null; end if;
  return jsonb_build_object(
    'name', a.name,
    'code', a.ref_code,
    'visits', (select coalesce(sum(visits), 0) from public.referral_visits where code = a.ref_code),
    'visits30', (select coalesce(sum(visits), 0) from public.referral_visits where code = a.ref_code and day > current_date - 30),
    'signups', (select count(*) from public.referrals where code = a.ref_code),
    'signups30', (select count(*) from public.referrals where code = a.ref_code and created_at > now() - interval '30 days'),
    'paying', 0,  -- paid plans are not live yet (packages/core/src/plans.json)
    'days', (
      select jsonb_object_agg(d::text, n order by d) from (
        select g::date d, (select coalesce(sum(visits), 0) from public.referral_visits v where v.code = a.ref_code and v.day = g::date) n
        from generate_series(current_date - 29, current_date, interval '1 day') g
      ) x),
    'posts', (
      select coalesce(jsonb_agg(jsonb_build_object('post', n.post, 'visits', n.visits, 'signups', n.signups, 'last', n.last)
        order by n.last desc nulls last, n.visits desc), '[]'::jsonb)
      from (
        select names.post,
          (select coalesce(sum(visits), 0) from public.referral_post_visits v where v.code = a.ref_code and v.post = names.post) visits,
          (select count(*) from public.referrals r where r.code = a.ref_code and coalesce(r.format, '') = names.post) signups,
          greatest(
            (select max(day) from public.referral_post_visits v where v.code = a.ref_code and v.post = names.post),
            (select max(created_at)::date from public.referrals r where r.code = a.ref_code and coalesce(r.format, '') = names.post)) last
        from (
          select post from public.referral_post_visits where code = a.ref_code
          union
          select coalesce(format, '') from public.referrals where code = a.ref_code
        ) names
      ) n)
  );
end;
$$;
revoke all on function public.creator_stats(text) from public;
grant execute on function public.creator_stats(text) to anon, authenticated;

-- ------------------------------------------------------------------ admin: add a creator directly

create or replace function public.admin_add_creator(p_name text, p_email text, p_platform text, p_handle text, p_ref_code text, p_note text default null)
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
  if code is null or code !~ '^[a-z0-9-]{2,30}$' then raise exception 'ref code: 2-30 of a-z, 0-9 and -'; end if;
  insert into public.creator_applications (name, email, platform, handle, ref_code, status, note)
  values (
    left(trim(coalesce(p_name, '')), 120),
    coalesce(nullif(trim(coalesce(p_email, '')), ''), 'whatsapp@icanspeak.it'),
    case when p_platform in ('instagram', 'tiktok', 'youtube', 'other') then p_platform else 'instagram' end,
    coalesce(nullif(trim(coalesce(p_handle, '')), ''), code),
    code, 'accepted', nullif(left(coalesce(p_note, ''), 3000), ''))
  returning * into rec;
  return to_jsonb(rec) || jsonb_build_object('signups', 0, 'visits', 0, 'visits30', 0);
exception when unique_violation then
  raise exception 'ref code "%" is already used by another creator', code;
end;
$$;
revoke all on function public.admin_add_creator(text, text, text, text, text, text) from public, anon;
grant execute on function public.admin_add_creator(text, text, text, text, text, text) to authenticated;

-- The status page lists this table too.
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
    from unnest(array['course_progress', 'lern_zaehler_tag', 'creator_applications', 'admins', 'referrals', 'referral_visits', 'referral_post_visits']) t
  );
end;
$$;
