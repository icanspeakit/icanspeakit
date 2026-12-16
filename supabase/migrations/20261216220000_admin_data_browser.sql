-- /intern/daten: every table of the project, read-only, for admins (like deutschacademy's "Daten" tab).
-- Two functions, both behind is_admin(); only the tables on the fixed list can be read.
-- Needs 20261205130000_admin_and_referrals.sql first. Idempotent.

create or replace function public.admin_data_tables()
returns text[]
language sql
immutable
as $$
  select array['course_progress', 'lern_zaehler_tag', 'lern_tage', 'verbinden_sets', 'meldungen',
    'creator_applications', 'referrals', 'referral_visits', 'referral_post_visits',
    'tutor_profiles', 'tutor_contact_reveals', 'admins'];
$$;
revoke all on function public.admin_data_tables() from public, anon, authenticated;

-- Every table on the list: does it exist, and how many rows.
create or replace function public.admin_data_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  t text;
  n bigint;
  res jsonb := '[]'::jsonb;
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  foreach t in array public.admin_data_tables() loop
    n := null;
    if to_regclass('public.' || quote_ident(t)) is not null then
      execute format('select count(*) from public.%I', t) into n;
    end if;
    res := res || jsonb_build_object('name', t, 'rows', n);
  end loop;
  return res;
end;
$$;

-- The latest rows of one table on the list (newest first where the table has a date column).
create or replace function public.admin_data_rows(p_table text, p_limit int default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  by_col text;
  res jsonb;
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  if p_table is null or not (p_table = any (public.admin_data_tables())) then
    raise exception 'unknown table' using errcode = '22023';
  end if;
  if to_regclass('public.' || quote_ident(p_table)) is null then return '[]'::jsonb; end if;
  select c.column_name into by_col
  from information_schema.columns c
  where c.table_schema = 'public' and c.table_name = p_table
    and c.column_name in ('created_at', 'updated_at', 'added_at', 'day')
  order by array_position(array['created_at', 'updated_at', 'added_at', 'day'], c.column_name::text)
  limit 1;
  execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from (select * from public.%I %s limit %s) x',
    p_table,
    case when by_col is null then '' else format('order by %I desc nulls last', by_col) end,
    least(greatest(coalesce(p_limit, 50), 1), 200))
  into res;
  return res;
end;
$$;

revoke all on function public.admin_data_overview() from public, anon;
revoke all on function public.admin_data_rows(text, int) from public, anon;
grant execute on function public.admin_data_overview() to authenticated;
grant execute on function public.admin_data_rows(text, int) to authenticated;
