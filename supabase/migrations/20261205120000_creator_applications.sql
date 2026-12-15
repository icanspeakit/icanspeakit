-- Creator partner applications: the form on icanspeak.it/creators (apps/hub/src/pages/creators.astro)
-- writes here, the admin lists and updates them (icanspeak.it/intern/creators, apps/admin/worker).
--
-- The hub is a static site with no server code, so the browser inserts with the public
-- publishable key. RLS lets anyone INSERT a new application and nothing else: nobody signed out
-- or signed in can read, change or delete a row. Only the admin Worker, with the service-role
-- key, reads and updates them (service_role bypasses RLS).
--
-- Idempotent. Apply with: psql "$SUPABASE_DB_URL" -f supabase/migrations/20261205120000_creator_applications.sql
-- (or paste it into the Supabase SQL editor).

create table if not exists public.creator_applications (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 120),
  email       text not null check (char_length(email) between 3 and 200 and email like '%@%'),
  platform    text not null default 'instagram' check (platform in ('instagram', 'tiktok', 'youtube', 'other')),
  handle      text not null check (char_length(handle) between 1 and 200),
  followers   int check (followers is null or followers between 0 and 1000000000),
  languages   text check (languages is null or char_length(languages) <= 200),
  topic       text check (topic is null or char_length(topic) <= 300),
  message     text check (message is null or char_length(message) <= 3000),
  ref_code    text check (ref_code is null or ref_code ~ '^[a-z0-9_-]{2,40}$'),
  status      text not null default 'new' check (status in ('new', 'contacted', 'accepted', 'declined')),
  note        text check (note is null or char_length(note) <= 3000),
  updated_at  timestamptz not null default now()
);

create index if not exists creator_applications_created_idx on public.creator_applications (created_at desc);

alter table public.creator_applications enable row level security;

revoke all on public.creator_applications from anon, authenticated;
grant insert (name, email, platform, handle, followers, languages, topic, message)
  on public.creator_applications to anon, authenticated;

-- Insert only, and only as a fresh application: status, note and ref_code are the admin's.
drop policy if exists "anyone: apply" on public.creator_applications;
create policy "anyone: apply" on public.creator_applications
  for insert to anon, authenticated
  with check (status = 'new' and note is null and ref_code is null);
