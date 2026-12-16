-- Tutor directory: one per course, e.g. icanspeak.it/francais/professeurs-particuliers
-- (packages/ui/src/components/TutorDirectory.astro, one thin page per course app).
--
--   * A tutor fills in the form on the course's directory page. The browser inserts with the
--     public publishable key; RLS allows INSERT of a fresh profile (status 'new') and nothing else.
--   * An admin approves, hides or declines it on icanspeak.it/intern/tutors (apps/admin), through
--     admin_tutors() / admin_update_tutor(), which check is_admin() like the other admin_* functions.
--   * The public page lists only approved profiles, through tutor_list(<course>). It never returns
--     the tutor's private email, the admin note or anything not meant for the card.
--
-- Needs 20261205130000_admin_and_referrals.sql first (is_admin()).
-- Idempotent. Apply with: psql "$SUPABASE_DB_URL" -f supabase/migrations/20261208120000_tutor_profiles.sql
-- (or paste it into the Supabase SQL editor).

create table if not exists public.tutor_profiles (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  course         text not null check (course in ('english', 'espanol', 'francais', 'portugues', 'italiano')),
  name           text not null check (char_length(name) between 1 and 80),
  email          text not null check (char_length(email) between 3 and 200 and email like '%@%'),
  headline       text not null check (char_length(headline) between 1 and 120),
  bio            text not null check (char_length(bio) between 20 and 1500),
  speaks         text check (speaks is null or char_length(speaks) <= 160),
  kids           boolean not null default false,
  adults         boolean not null default true,
  levels         text[] not null default '{}' check (levels <@ array['beginner', 'intermediate', 'advanced', 'exam']::text[]),
  online         boolean not null default true,
  in_person      boolean not null default false,
  city           text check (city is null or char_length(city) <= 80),
  country        text check (country is null or char_length(country) <= 60),
  price          text check (price is null or char_length(price) <= 60),
  contact_kind   text not null check (contact_kind in ('email', 'whatsapp', 'website')),
  contact_value  text not null check (char_length(contact_value) between 3 and 200),
  confirmed      boolean not null check (confirmed),  -- 18+, independent, the details are true, terms accepted
  status         text not null default 'new' check (status in ('new', 'approved', 'hidden', 'declined')),
  note           text check (note is null or char_length(note) <= 3000),
  updated_at     timestamptz not null default now(),
  check (kids or adults),
  check (online or in_person),
  check (not in_person or city is not null)
);

create index if not exists tutor_profiles_course_idx on public.tutor_profiles (course, status, created_at desc);

alter table public.tutor_profiles enable row level security;

revoke all on public.tutor_profiles from anon, authenticated;
grant insert (course, name, email, headline, bio, speaks, kids, adults, levels, online, in_person,
              city, country, price, contact_kind, contact_value, confirmed)
  on public.tutor_profiles to anon, authenticated;

drop policy if exists "anyone: list yourself" on public.tutor_profiles;
create policy "anyone: list yourself" on public.tutor_profiles
  for insert to anon, authenticated
  with check (status = 'new' and note is null);

-- ------------------------------------------------------------------ the public list

create or replace function public.tutor_list(p_course text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', t.id, 'name', t.name, 'headline', t.headline, 'bio', t.bio, 'speaks', t.speaks,
      'kids', t.kids, 'adults', t.adults, 'levels', to_jsonb(t.levels),
      'online', t.online, 'in_person', t.in_person, 'city', t.city, 'country', t.country,
      'price', t.price, 'contact_kind', t.contact_kind, 'contact_value', t.contact_value)
    order by t.updated_at desc), '[]'::jsonb)
  from public.tutor_profiles t
  where t.course = p_course and t.status = 'approved';
$$;
revoke all on function public.tutor_list(text) from public;
grant execute on function public.tutor_list(text) to anon, authenticated;

-- ------------------------------------------------------------------ admin

create or replace function public.admin_tutors()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]'::jsonb) from public.tutor_profiles t);
end;
$$;

create or replace function public.admin_update_tutor(p_id uuid, p_status text, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.tutor_profiles;
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  if p_status not in ('new', 'approved', 'hidden', 'declined') then raise exception 'unknown status'; end if;
  update public.tutor_profiles
    set status = p_status, note = nullif(left(coalesce(p_note, ''), 3000), ''), updated_at = now()
    where id = p_id
    returning * into rec;
  if not found then raise exception 'profile not found'; end if;
  return to_jsonb(rec);
end;
$$;

-- Delete for good (a tutor asks to be removed, GDPR Art. 17).
create or replace function public.admin_delete_tutor(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  delete from public.tutor_profiles where id = p_id;
  return found;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['admin_tutors()', 'admin_update_tutor(uuid, text, text)', 'admin_delete_tutor(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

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
    from unnest(array['course_progress', 'lern_zaehler_tag', 'creator_applications', 'admins', 'referrals', 'referral_visits', 'referral_post_visits', 'tutor_profiles', 'meldungen']) t
  );
end;
$$;
