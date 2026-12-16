-- meldungen: "Report a problem" from the courses (⚑ on every exercise, quiz, game and worksheet;
-- src/lib/meldung.js in each course) → icanspeak.it/intern/meldungen (apps/admin).
-- Port of deutschacademy 20261004160000_meldungen.sql; same column names, so the scripts
-- meldungen-export.mjs / meldungen-schliessen.mjs in the course apps keep working.
--
-- DIFFERENT FROM UPSTREAM: the course apps are static and have no server route, so there is
-- no service-role insert. The browser calls melde_problem() with the public key
-- (packages/core/src/meldungApi.js); the function checks everything itself: shape, sizes, 30 reports
-- an hour per browser, 500 an hour in total. Nobody can read or write the table directly.
--
-- No personal data beyond the need: no IP, no e-mail, no account id. client_hash is a hash of a
-- random id the browser made (only for the limit). Reports older than 12 months are deleted (the
-- privacy pages promise it): melde_problem() does it on the way.
--
-- Needs 20261205130000_admin_and_referrals.sql first (is_admin()).
-- Idempotent. Apply with: psql "$SUPABASE_DB_URL" -f supabase/migrations/20261216190000_meldungen.sql
-- (or paste it into the Supabase SQL editor).

create table if not exists public.meldungen (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- null: waited in a browser from before 2026-12-16, when the course was not noted yet.
  course           text check (course in ('english', 'espanol', 'francais', 'portugues', 'italiano', 'ellinika')),
  -- "<prefix>:<set>/<item>", e.g. g:articles/2/5 (src/lib/meldungRef.js).
  ref              text not null check (ref ~ '^[a-z]{1,2}:[a-z0-9][a-z0-9._/+:-]{0,117}$'),
  fingerprint      text check (fingerprint ~ '^[0-9a-f]{6}$'),
  quelle           text not null check (quelle in ('lernende', 'dev', 'skript')),
  grund            text not null check (grund in ('antwort_falsch', 'unklar', 'fehler_deutsch', 'technisch', 'sonstiges', 'flag')),
  text             text check (char_length(text) <= 1000),
  -- what the learner saw: question, options, expected answer, their answer.
  snapshot         jsonb not null default '{}'::jsonb
                   check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 8192),
  -- path inside the course, e.g. /grammar/articles#ex-2
  seite            text check (char_length(seite) <= 300 and seite ~ '^/([^/\\]|$)'),
  plattform        text not null default 'web' check (plattform in ('web', 'app')),
  ui_sprache       text check (ui_sprache ~ '^[a-z]{2,3}(-[a-z0-9]{2,8})?$'),
  client_hash      text check (client_hash ~ '^[0-9a-f]{32}$'),
  posthog_session  text check (posthog_session ~ '^[A-Za-z0-9-]{8,100}$'),
  status           text not null default 'offen' check (status in ('offen', 'erledigt', 'kein_fehler', 'doppelt')),
  erledigt_commit  text check (erledigt_commit ~ '^[0-9a-f]{7,40}$'),
  notiz            text check (char_length(notiz) <= 2000)
);

create index if not exists meldungen_status_idx on public.meldungen (status, created_at desc);
create index if not exists meldungen_created_idx on public.meldungen (created_at);
create index if not exists meldungen_client_idx on public.meldungen (client_hash, created_at desc) where client_hash is not null;

alter table public.meldungen enable row level security;
revoke all on public.meldungen from anon, authenticated;

-- ------------------------------------------------------------------ the learner's side

-- p is the body meldung.js builds. Returns {"id": …} or {"error": "invalid" | "rate"}.
create or replace function public.melde_problem(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  admin boolean := public.is_admin();
  hash text := case when char_length(p->>'client_id') between 8 and 100 then md5('isk-meldung:' || (p->>'client_id')) end;
  ui text := lower(p->>'ui_sprache');
  new_id uuid;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return '{"error":"invalid"}'; end if;
  -- 'flag' is the admins' one-tap reason.
  if p->>'grund' = 'flag' and not admin then return '{"error":"invalid"}'; end if;

  if not admin then
    if hash is null then return '{"error":"invalid"}'; end if;
    if (select count(*) from public.meldungen where client_hash = hash and created_at > now() - interval '1 hour') >= 30
       or (select count(*) from public.meldungen where created_at > now() - interval '1 hour') >= 500 then
      return '{"error":"rate"}';
    end if;
  end if;

  delete from public.meldungen where created_at < now() - interval '12 months';

  insert into public.meldungen
    (course, ref, fingerprint, quelle, grund, text, snapshot, seite, ui_sprache, client_hash, posthog_session)
  values (
    p->>'course', p->>'ref',
    case when p->>'fingerprint' ~ '^[0-9a-f]{6}$' then p->>'fingerprint' end,
    case when admin then 'dev' else 'lernende' end,
    p->>'grund',
    nullif(trim(p->>'text'), ''),
    coalesce(nullif(p->'snapshot', 'null'::jsonb), '{}'::jsonb),
    case when p->>'seite' ~ '^/([^/\\]|$)' then left(p->>'seite', 300) end,
    case when ui ~ '^[a-z]{2,3}(-[a-z0-9]{2,8})?$' then ui end,
    hash,
    case when p->>'posthog_session' ~ '^[A-Za-z0-9-]{8,100}$' then p->>'posthog_session' end)
  returning id into new_id;
  return jsonb_build_object('id', new_id);
exception when check_violation or not_null_violation then
  return '{"error":"invalid"}';
end;
$$;
revoke all on function public.melde_problem(jsonb) from public;
grant execute on function public.melde_problem(jsonb) to anon, authenticated;

-- ------------------------------------------------------------------ admin

-- Every open report (newest 2000) and the ones closed in the last 90 days (newest 500).
create or replace function public.admin_reports()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(x) - 'client_hash' order by x.created_at desc), '[]'::jsonb)
    from (
      (select * from public.meldungen where status = 'offen' order by created_at desc limit 2000)
      union all
      (select * from public.meldungen where status <> 'offen' and updated_at > now() - interval '90 days' order by updated_at desc limit 500)
    ) x
  );
end;
$$;

create or replace function public.admin_report_counts()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  return (
    select jsonb_build_object(
      'open', count(*) filter (where status = 'offen'),
      'new7', count(*) filter (where created_at > now() - interval '7 days'))
    from public.meldungen
  );
end;
$$;

-- Closes or reopens reports (all of one item at once). Returns how many changed.
create or replace function public.admin_update_reports(p_ids uuid[], p_status text, p_note text default null, p_commit text default null)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
  c text := nullif(lower(trim(coalesce(p_commit, ''))), '');
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('offen', 'erledigt', 'kein_fehler', 'doppelt') then raise exception 'unknown status'; end if;
  if c is not null and c !~ '^[0-9a-f]{7,40}$' then raise exception 'commit: 7-40 hex characters'; end if;
  update public.meldungen
    set status = p_status, notiz = nullif(left(trim(coalesce(p_note, '')), 2000), ''),
        erledigt_commit = case when p_status = 'erledigt' then c end, updated_at = now()
    where id = any (p_ids);
  get diagnostics n = row_count;
  return n;
end;
$$;

-- For good: spam, or someone wrote personal data into the comment.
create or replace function public.admin_delete_reports(p_ids uuid[])
returns int
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  delete from public.meldungen where id = any (p_ids);
  get diagnostics n = row_count;
  return n;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['admin_reports()', 'admin_report_counts()', 'admin_update_reports(uuid[], text, text, text)', 'admin_delete_reports(uuid[])'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

-- PostgREST sees the new functions at once.
notify pgrst, 'reload schema';
