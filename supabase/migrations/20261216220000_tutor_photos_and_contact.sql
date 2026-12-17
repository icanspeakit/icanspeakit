-- Tutor directory, part 2 (2026-12-16): a profile photo, and contact details only for signed-in learners.
--
--   * Photo: the form crops the picture to a 480 px square in the browser (WebP, or JPEG where the
--     browser cannot write WebP, e.g. Safari) and uploads it to the
--     public storage bucket tutor-photos as new/<random uuid>.webp (or .jpg), then saves that path with the
--     profile (photo_path). Anyone may upload such a file (like the profile itself); nobody but an
--     admin may overwrite or delete one. The path is a random uuid, so a photo of a profile that
--     is not approved yet cannot be found. tutor_list() returns photo_path only for approved profiles.
--   * Contact: tutor_list() no longer returns contact_value, only contact_kind ("email", "whatsapp",
--     "website") for the button. A signed-in learner gets the value from tutor_contact(<id>), which
--     logs the request (tutor_contact_reveals: who, which tutor, when) and allows 40 a day per
--     account, so the list cannot be scraped for phone numbers and emails.
--   * Admin: admin_remove_tutor_photo(<id>) clears the photo of a profile and returns its path; the
--     admin page then deletes the file (the storage policy below lets admins delete in this bucket).
--     admin_delete_tutor() now returns the photo path too (or null), for the same clean-up.
--
-- Needs 20261208120000_tutor_profiles.sql first. Idempotent. Apply with:
--   psql "$SUPABASE_DB_URL" -f supabase/migrations/20261216220000_tutor_photos_and_contact.sql
-- (or paste it into the Supabase SQL editor).

-- ------------------------------------------------------------------ photo

alter table public.tutor_profiles add column if not exists photo_path text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'tutor_profiles_photo_path_check') then
    alter table public.tutor_profiles add constraint tutor_profiles_photo_path_check
      check (photo_path is null or photo_path ~ '^new/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$');
  end if;
end;
$$;
grant insert (photo_path) on public.tutor_profiles to anon, authenticated;

-- Public bucket: the public URL serves the file, no SELECT policy needed. 1 MB, WebP or JPEG.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tutor-photos', 'tutor-photos', true, 1048576, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "tutor photos: anyone uploads a new one" on storage.objects;
create policy "tutor photos: anyone uploads a new one" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'tutor-photos'
    and name ~ '^new/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$'
  );

drop policy if exists "tutor photos: admins delete" on storage.objects;
create policy "tutor photos: admins delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'tutor-photos' and public.is_admin());

-- ------------------------------------------------------------------ the public list, without contact values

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
      'price', t.price, 'contact_kind', t.contact_kind, 'photo_path', t.photo_path)
    order by t.updated_at desc), '[]'::jsonb)
  from public.tutor_profiles t
  where t.course = p_course and t.status = 'approved';
$$;
revoke all on function public.tutor_list(text) from public;
grant execute on function public.tutor_list(text) to anon, authenticated;

-- ------------------------------------------------------------------ contact, signed in only

create table if not exists public.tutor_contact_reveals (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  tutor_id   uuid not null references public.tutor_profiles (id) on delete cascade
);
create index if not exists tutor_contact_reveals_user_idx on public.tutor_contact_reveals (user_id, at desc);
create index if not exists tutor_contact_reveals_tutor_idx on public.tutor_contact_reveals (tutor_id, at desc);
alter table public.tutor_contact_reveals enable row level security;
revoke all on public.tutor_contact_reveals from anon, authenticated;

create or replace function public.tutor_contact(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rec public.tutor_profiles;
begin
  if uid is null then raise exception 'sign in first' using errcode = '28000'; end if;
  select * into rec from public.tutor_profiles where id = p_id and status = 'approved';
  if not found then raise exception 'tutor not found' using errcode = 'P0002'; end if;
  -- The same tutor again is free; new tutors count towards 40 a day.
  if not exists (select 1 from public.tutor_contact_reveals where user_id = uid and tutor_id = p_id)
     and (select count(distinct tutor_id) from public.tutor_contact_reveals
          where user_id = uid and at > now() - interval '1 day') >= 40 then
    raise exception 'too many tutors today, please try again tomorrow' using errcode = '54000';
  end if;
  insert into public.tutor_contact_reveals (user_id, tutor_id) values (uid, p_id);
  return jsonb_build_object('contact_kind', rec.contact_kind, 'contact_value', rec.contact_value);
end;
$$;
revoke all on function public.tutor_contact(uuid) from public, anon;
grant execute on function public.tutor_contact(uuid) to authenticated;

-- ------------------------------------------------------------------ admin

create or replace function public.admin_remove_tutor_photo(p_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  old text;
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  select photo_path into old from public.tutor_profiles where id = p_id;
  update public.tutor_profiles set photo_path = null, updated_at = now() where id = p_id;
  return old;
end;
$$;

-- Was: returns boolean. Now returns the photo path of the deleted profile (or null), so the admin
-- page can delete the file as well. Dropped first because the return type changes.
drop function if exists public.admin_delete_tutor(uuid);
create function public.admin_delete_tutor(p_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  old text;
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  delete from public.tutor_profiles where id = p_id returning photo_path into old;
  if not found then raise exception 'profile not found'; end if;
  return old;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['admin_remove_tutor_photo(uuid)', 'admin_delete_tutor(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

-- How often learners asked for a tutor's contact (for the admin page; later for the tutors themselves).
create or replace function public.admin_tutor_contact_counts()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  return (select coalesce(jsonb_object_agg(tutor_id, n), '{}'::jsonb)
          from (select tutor_id, count(distinct user_id) n from public.tutor_contact_reveals group by tutor_id) x);
end;
$$;
revoke all on function public.admin_tutor_contact_counts() from public, anon;
grant execute on function public.admin_tutor_contact_counts() to authenticated;
